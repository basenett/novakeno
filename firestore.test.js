const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const ALICE_UID = "alice_player_1";
const BOB_UID = "bob_player_2";
const ADMIN_UID = "admin_rayan_1";
const ADMIN_EMAIL = "rayanitawfiq@gmail.com";

const [emulatorHost, emulatorPortStr] = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085").split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

function currentServerRoundEstimate(dur = 180) {
  return Math.floor(Date.now() / (dur * 1000)) + 839850;
}

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  if (testEnv) {
    await testEnv.clearFirestore();
  }
});

function validUserPayload(uid, email = "alice@example.com", balance = 0) {
  const now = new Date(Date.now() - 2000);
  return {
    userId: uid,
    displayName: "Alice Nova",
    email,
    avatarUrl: "https://example.com/avatar.png",
    role: "player",
    status: "active",
    balance,
    totalWagered: 0,
    totalWon: 0,
    gamesPlayed: 0,
    gamesWon: 0,
    bestMultiplier: 0,
    createdAt: now,
    updatedAt: now,
  };
}

test("Unauthenticated users are denied across all collections", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  await assertFails(unauthDb.collection("users").doc(ALICE_UID).get());
  await assertFails(unauthDb.collection("keno_rounds").get());
  await assertFails(unauthDb.collection("promo_codes").doc("NOVAPRO").get());
  await assertFails(unauthDb.collection("game_config").doc("live_settings").get());
  await assertFails(unauthDb.collection("payment_methods").get());
  await assertFails(unauthDb.collection("balance_logs").get());
});

test("User profile signup, isolation, and anti-balance/role-tampering", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID, { email: "alice@example.com", email_verified: true }).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID, { email: "bob@example.com", email_verified: true }).firestore();

  await assertSucceeds(aliceDb.collection("users").doc(ALICE_UID).set(validUserPayload(ALICE_UID)));

  // Role escalation or non-zero balance on signup fails
  await assertFails(
    bobDb.collection("users").doc(BOB_UID).set({
      ...validUserPayload(BOB_UID, "bob@example.com"),
      role: "admin",
    })
  );
  await assertFails(
    bobDb.collection("users").doc(BOB_UID).set({
      ...validUserPayload(BOB_UID, "bob@example.com", 25000),
    })
  );
  await assertFails(
    bobDb.collection("users").doc(BOB_UID).set({
      ...validUserPayload(BOB_UID, "bob@example.com", 9999999),
    })
  );

  await assertFails(bobDb.collection("users").doc(ALICE_UID).get());
  await assertFails(bobDb.collection("users").get());

  // Arbitrary balance boost without settling games or promo fails
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).update({
      balance: 50000,
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Role escalation fails
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).update({
      role: "admin",
      updatedAt: new Date(Date.now() - 400),
    })
  );
});

test("Email spoofing test: unverified admin email is rejected; verified admin succeeds", async () => {
  const spoofedAdminDb = testEnv.authenticatedContext("spoof_uid", {
    email: ADMIN_EMAIL,
    email_verified: false,
  }).firestore();

  const verifiedAdminDb = testEnv.authenticatedContext(ADMIN_UID, {
    email: ADMIN_EMAIL,
    email_verified: true,
  }).firestore();

  const now = new Date(Date.now() - 2000);
  const configPayload = {
    roundDurationSeconds: 180,
    happyHourMultiplier: 1.0,
    autoDrawEnabled: true,
    proModeBannerText: "LIVE 3-MINUTE KENO STUDIO",
    maintenanceMode: false,
    updatedByUid: ADMIN_UID,
    updatedAt: now,
  };

  await assertFails(spoofedAdminDb.collection("game_config").doc("live_settings").set(configPayload));
  await assertSucceeds(verifiedAdminDb.collection("game_config").doc("live_settings").set(configPayload));
});

test("Keno tickets: enforces min 1,000 IQD stake, server round lock, balance hold, and WIN/LOST settlement", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const now = new Date(Date.now() - 3000);
  const roundNow = currentServerRoundEstimate(180);
  const drawn = [1, 3, 6, 7, 14, 18, 22, 27, 31, 35, 40, 44, 49, 53, 58, 61, 67, 70, 74, 79];

  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const adminFs = ctx.firestore();
    await adminFs.collection("users").doc(ALICE_UID).set(validUserPayload(ALICE_UID, "alice@example.com", 25000));
    await adminFs.collection("keno_rounds").doc(`round_${roundNow - 1}`).set({
      roundNumber: roundNow - 1,
      drawnNumbers: drawn,
      status: "COMPLETED",
      boostMultiplier: 1.0,
      totalPool: 0,
      createdByUid: ALICE_UID,
      createdAt: now,
      updatedAt: now,
    });
  });

  // Reject betting on past/already-drawing round
  await assertFails(
    aliceDb.runTransaction(async (tx) => {
      const uRef = aliceDb.collection("users").doc(ALICE_UID);
      await tx.get(uRef);
      tx.update(uRef, { balance: 24000, totalWagered: 1000, updatedAt: new Date(Date.now() - 500) });
      tx.set(uRef.collection("tickets").doc("tkt_past"), {
        userId: ALICE_UID,
        roundNumber: roundNow - 1,
        selectedNumbers: [6, 7, 67, 77],
        drawnNumbers: [],
        matchedNumbers: [],
        stake: 1000,
        multiplier: 0,
        betType: "SYSTEM",
        payout: 0,
        status: "PENDING",
        createdAt: now,
        updatedAt: now,
      });
    })
  );

  // Valid transaction: deducts balance and creates PENDING ticket for current round
  await assertSucceeds(
    aliceDb.runTransaction(async (tx) => {
      const uRef = aliceDb.collection("users").doc(ALICE_UID);
      await tx.get(uRef);
      tx.update(uRef, { balance: 24000, totalWagered: 1000, updatedAt: new Date(Date.now() - 500) });
      tx.set(uRef.collection("tickets").doc("tkt_1"), {
        userId: ALICE_UID,
        roundNumber: roundNow,
        selectedNumbers: [6, 7, 67, 77],
        drawnNumbers: [],
        matchedNumbers: [],
        stake: 1000,
        multiplier: 0,
        betType: "SYSTEM",
        payout: 0,
        status: "PENDING",
        createdAt: now,
        updatedAt: now,
      });
    })
  );

  // Mark round COMPLETED via privileged context then settle ticket cleanly as WIN
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await ctx.firestore().collection("keno_rounds").doc(`round_${roundNow}`).set({
      roundNumber: roundNow,
      drawnNumbers: drawn,
      status: "COMPLETED",
      boostMultiplier: 1.0,
      totalPool: 1000,
      createdByUid: ALICE_UID,
      createdAt: now,
      updatedAt: now,
    });
  });

  const tkt1 = aliceDb.collection("users").doc(ALICE_UID).collection("tickets").doc("tkt_1");
  await assertSucceeds(
    tkt1.update({
      drawnNumbers: drawn,
      matchedNumbers: [6, 7, 67],
      multiplier: 10,
      payout: 10000,
      status: "WIN",
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Cannot re-edit settled ticket
  await assertFails(
    tkt1.update({
      payout: 999999,
      updatedAt: new Date(Date.now() - 200),
    })
  );

  await assertFails(bobDb.collection("users").doc(ALICE_UID).collection("tickets").get());
});

test("Global live rounds & IQD promo codes", async () => {
  const adminDb = testEnv.authenticatedContext(ADMIN_UID, {
    email: ADMIN_EMAIL,
    email_verified: true,
  }).firestore();
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const now = new Date(Date.now() - 2000);
  const roundNow = currentServerRoundEstimate(180);

  await aliceDb.collection("users").doc(ALICE_UID).set(validUserPayload(ALICE_UID));

  await assertSucceeds(
    aliceDb.collection("keno_rounds").doc(`round_${roundNow}`).set({
      roundNumber: roundNow,
      drawnNumbers: [1, 2, 4, 11, 12, 15, 19, 23, 24, 29, 31, 39, 41, 53, 65, 66, 72, 74, 77, 79],
      status: "COMPLETED",
      boostMultiplier: 1.0,
      totalPool: 1000,
      createdByUid: ALICE_UID,
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertSucceeds(
    adminDb.collection("promo_codes").doc("KENO5000").set({
      code: "KENO5000",
      rewardCoins: 5000,
      maxUses: 100,
      usedCount: 0,
      active: true,
      createdByUid: ADMIN_UID,
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertSucceeds(
    aliceDb.runTransaction(async (tx) => {
      const pRef = aliceDb.collection("promo_codes").doc("KENO5000");
      const rRef = aliceDb.collection("users").doc(ALICE_UID).collection("redeemed_promos").doc("KENO5000");
      const uRef = aliceDb.collection("users").doc(ALICE_UID);
      await tx.get(pRef);
      await tx.get(rRef);
      await tx.get(uRef);
      tx.update(pRef, { usedCount: 1, updatedAt: new Date(Date.now() - 400) });
      tx.set(rRef, { userId: ALICE_UID, code: "KENO5000", rewardCoins: 5000, createdAt: new Date(Date.now() - 400) });
      tx.update(uRef, { balance: 5000, lastRedeemedCode: "KENO5000", updatedAt: new Date(Date.now() - 400) });
    })
  );
});

test("Deposit (>= 2,000 IQD), Withdraw (>= 10,000 IQD with immediate hold), Payment Methods & Admin User Management", async () => {
  const adminDb = testEnv.authenticatedContext(ADMIN_UID, {
    email: ADMIN_EMAIL,
    email_verified: true,
  }).firestore();
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const now = new Date(Date.now() - 2000);

  await assertSucceeds(aliceDb.collection("users").doc(ALICE_UID).set(validUserPayload(ALICE_UID)));
  // Admin credits Alice 25,000 IQD so she can test withdraw hold
  await assertSucceeds(
    adminDb.collection("users").doc(ALICE_UID).update({
      balance: 25000,
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Admin creates payment method; normal user cannot
  await assertFails(
    aliceDb.collection("payment_methods").doc("pm_fib").set({
      name: "FIB",
      accountHolderName: "Nova Agent",
      accountNumber: "07500000000",
      depositEnabled: true,
      withdrawEnabled: true,
      updatedByUid: ALICE_UID,
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    adminDb.collection("payment_methods").doc("pm_fib").set({
      name: "FIB",
      accountHolderName: "Nova Agent",
      accountNumber: "07500000000",
      notes: "Send IQD and upload screenshot",
      depositEnabled: true,
      withdrawEnabled: true,
      updatedByUid: ADMIN_UID,
      createdAt: now,
      updatedAt: now,
    })
  );

  // Deposit of 2,000 IQD succeeds; 1,000 IQD fails
  await assertSucceeds(
    aliceDb.collection("wallet_requests").doc("req_dep_1").set({
      userId: ALICE_UID,
      userName: "Alice Nova",
      userEmail: "alice@example.com",
      type: "DEPOSIT",
      method: "FIB",
      methodId: "pm_fib",
      amount: 2000,
      amountSent: 2000,
      accountNumber: "07801234567",
      senderAccountName: "Alice",
      transferReference: "TXN-123",
      note: "TXN-123",
      status: "PENDING",
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertFails(
    aliceDb.collection("wallet_requests").doc("req_dep_too_small").set({
      userId: ALICE_UID,
      userName: "Alice Nova",
      userEmail: "alice@example.com",
      type: "DEPOSIT",
      method: "FIB",
      amount: 1000,
      accountNumber: "07801234567",
      note: "",
      status: "PENDING",
      createdAt: now,
      updatedAt: now,
    })
  );

  // Withdraw under 10,000 IQD or without deducting balance fails
  await assertFails(
    aliceDb.collection("wallet_requests").doc("req_wd_no_hold").set({
      userId: ALICE_UID,
      userName: "Alice Nova",
      userEmail: "alice@example.com",
      type: "WITHDRAW",
      method: "FIB",
      amount: 10000,
      accountNumber: "07801234567",
      note: "",
      status: "PENDING",
      createdAt: now,
      updatedAt: now,
    })
  );

  // Atomic withdraw with balance hold succeeds
  await assertSucceeds(
    aliceDb.runTransaction(async (tx) => {
      const uRef = aliceDb.collection("users").doc(ALICE_UID);
      await tx.get(uRef);
      tx.update(uRef, { balance: 15000, updatedAt: new Date(Date.now() - 300) });
      tx.set(aliceDb.collection("wallet_requests").doc("req_wd_1"), {
        userId: ALICE_UID,
        userName: "Alice Nova",
        userEmail: "alice@example.com",
        type: "WITHDRAW",
        method: "FIB",
        methodId: "pm_fib",
        amount: 10000,
        accountNumber: "07801234567",
        accountHolderName: "Alice Nova",
        note: "Alice Nova",
        status: "PENDING",
        createdAt: now,
        updatedAt: now,
      });
    })
  );

  // Filtered owner list succeeds; Bob cannot inspect Alice's requests
  await assertSucceeds(aliceDb.collection("wallet_requests").where("userId", "==", ALICE_UID).get());
  await assertFails(bobDb.collection("wallet_requests").get());

  // Admin can reject with adminNote and create balance_log
  await assertSucceeds(
    adminDb.collection("wallet_requests").doc("req_dep_1").update({
      status: "REJECTED",
      adminNote: "Blurry receipt",
      processedByUid: ADMIN_UID,
      updatedAt: new Date(Date.now() - 300),
    })
  );

  await assertSucceeds(
    adminDb.collection("balance_logs").doc("log_1").set({
      userId: ALICE_UID,
      userName: "Alice Nova",
      delta: 5000,
      balanceBefore: 15000,
      balanceAfter: 20000,
      note: "Manual bonus",
      adminUid: ADMIN_UID,
      adminEmail: ADMIN_EMAIL,
      createdAt: new Date(Date.now() - 300),
    })
  );
  await assertFails(
    aliceDb.collection("balance_logs").doc("log_bad").set({
      userId: ALICE_UID,
      userName: "Alice Nova",
      delta: 5000,
      balanceBefore: 15000,
      balanceAfter: 20000,
      note: "Self",
      adminUid: ALICE_UID,
      adminEmail: "alice@example.com",
      createdAt: new Date(Date.now() - 300),
    })
  );
});

test("Integration settings: admin configures Telegram bot and signed-in players can read", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const adminDb = testEnv.authenticatedContext(ADMIN_UID, {
    email: ADMIN_EMAIL,
    email_verified: true,
  }).firestore();
  const now = new Date(Date.now() - 1000);

  const tgPayload = {
    enabled: true,
    botToken: "123456:ABC-DEF",
    chatId: "-100998877",
    notifyDeposit: true,
    notifyWithdraw: true,
    updatedByUid: ADMIN_UID,
    updatedAt: now,
  };

  await assertFails(unauthDb.collection("integration_settings").doc("telegram").get());
  await assertFails(
    aliceDb.collection("integration_settings").doc("telegram").set({
      ...tgPayload,
      updatedByUid: ALICE_UID,
    })
  );
  await assertSucceeds(adminDb.collection("integration_settings").doc("telegram").set(tgPayload));
  await assertSucceeds(aliceDb.collection("integration_settings").doc("telegram").get());
});

test("App notifications: admins broadcast/target users; users only read ALL or own notifications", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const adminDb = testEnv.authenticatedContext(ADMIN_UID, {
    email: ADMIN_EMAIL,
    email_verified: true,
  }).firestore();
  const now = new Date(Date.now() - 1000);

  const userNotif = {
    targetType: "USER",
    targetUid: ALICE_UID,
    targetName: "Alice Nova",
    category: "WALLET_STATUS",
    title: "Deposit Approved",
    body: "Your deposit of 10,000 IQD via FIB was approved.",
    walletType: "DEPOSIT",
    walletStatus: "APPROVED",
    amount: 10000,
    method: "FIB",
    senderUid: ADMIN_UID,
    createdAt: now,
  };

  const broadcastAd = {
    targetType: "ALL",
    targetUid: "",
    targetName: "All Users",
    category: "AD",
    title: "Weekend 1.15x Boost!",
    body: "Play live Keno rounds tonight with 1.15x boosted payouts.",
    badgeText: "LIVE AD",
    senderUid: ADMIN_UID,
    createdAt: now,
  };

  await assertFails(aliceDb.collection("notifications").doc("n1").set({ ...userNotif, senderUid: ALICE_UID }));
  await assertSucceeds(adminDb.collection("notifications").doc("n1").set(userNotif));
  await assertSucceeds(adminDb.collection("notifications").doc("n2").set(broadcastAd));

  await assertSucceeds(aliceDb.collection("notifications").doc("n1").get());
  await assertSucceeds(aliceDb.collection("notifications").doc("n2").get());
  await assertFails(bobDb.collection("notifications").doc("n1").get());
  await assertSucceeds(bobDb.collection("notifications").doc("n2").get());
  await assertSucceeds(aliceDb.collection("notifications").where("targetUid", "==", ALICE_UID).get());
  await assertSucceeds(bobDb.collection("notifications").where("targetType", "==", "ALL").get());
});


