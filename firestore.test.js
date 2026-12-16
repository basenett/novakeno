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

function validUserPayload(uid, email = "alice@example.com") {
  const now = new Date(Date.now() - 2000);
  return {
    userId: uid,
    displayName: "Alice Nova",
    email,
    avatarUrl: "https://example.com/avatar.png",
    role: "player",
    status: "active",
    balance: 25000,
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
});

test("User profile signup (25,000 IQD), isolation, and anti-privilege-escalation", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID, { email: "alice@example.com", email_verified: true }).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID, { email: "bob@example.com", email_verified: true }).firestore();

  await assertSucceeds(aliceDb.collection("users").doc(ALICE_UID).set(validUserPayload(ALICE_UID)));

  await assertFails(
    bobDb.collection("users").doc(BOB_UID).set({
      ...validUserPayload(BOB_UID, "bob@example.com"),
      role: "admin",
    })
  );

  await assertFails(
    bobDb.collection("users").doc(BOB_UID).set({
      ...validUserPayload(BOB_UID, "bob@example.com"),
      balance: 9999999,
    })
  );

  await assertFails(bobDb.collection("users").doc(ALICE_UID).get());
  await assertFails(bobDb.collection("users").get());

  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).update({
      balance: 28000,
      totalWagered: 1000,
      totalWon: 4000,
      gamesPlayed: 1,
      gamesWon: 1,
      bestMultiplier: 4.0,
      updatedAt: new Date(Date.now() - 500),
    })
  );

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

test("Keno tickets: enforces min 1,000 IQD stake, multi-set creation, and settlement lock", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const now = new Date(Date.now() - 3000);

  // Reject stake under 1,000 IQD
  await assertFails(
    aliceDb.collection("users").doc(ALICE_UID).collection("tickets").doc("tkt_low").set({
      userId: ALICE_UID,
      roundNumber: 839859,
      selectedNumbers: [7, 14, 21, 35],
      drawnNumbers: [],
      matchedNumbers: [],
      stake: 500,
      multiplier: 0,
      betType: "SYSTEM",
      payout: 0,
      status: "PENDING",
      createdAt: now,
      updatedAt: now,
    })
  );

  // Valid >= 1,000 IQD multi-set tickets
  const tkt1 = aliceDb.collection("users").doc(ALICE_UID).collection("tickets").doc("tkt_1");
  await assertSucceeds(
    tkt1.set({
      userId: ALICE_UID,
      roundNumber: 839859,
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
    })
  );

  const tkt2 = aliceDb.collection("users").doc(ALICE_UID).collection("tickets").doc("tkt_2");
  await assertSucceeds(
    tkt2.set({
      userId: ALICE_UID,
      roundNumber: 839859,
      selectedNumbers: [19, 42, 61, 73],
      drawnNumbers: [],
      matchedNumbers: [],
      stake: 2000,
      multiplier: 0,
      betType: "ALL_IN",
      payout: 0,
      status: "PENDING",
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertSucceeds(
    tkt1.update({
      drawnNumbers: [1, 3, 6, 7, 14, 18, 22, 27, 31, 35, 40, 44, 49, 53, 58, 61, 67, 70, 74, 79],
      matchedNumbers: [6, 7, 67],
      multiplier: 10,
      payout: 10000,
      status: "SETTLED",
      updatedAt: new Date(Date.now() - 500),
    })
  );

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

  await assertSucceeds(
    aliceDb.collection("keno_rounds").doc("round_839859").set({
      roundNumber: 839859,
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
    aliceDb.collection("promo_codes").doc("KENO5000").update({
      usedCount: 1,
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertSucceeds(
    aliceDb.collection("users").doc(ALICE_UID).collection("redeemed_promos").doc("KENO5000").set({
      userId: ALICE_UID,
      code: "KENO5000",
      rewardCoins: 5000,
      createdAt: new Date(Date.now() - 500),
    })
  );
});

test("Deposit & Withdraw wallet requests enforce ownership, limits, and admin approval", async () => {
  const adminDb = testEnv.authenticatedContext(ADMIN_UID, {
    email: ADMIN_EMAIL,
    email_verified: true,
  }).firestore();
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const now = new Date(Date.now() - 2000);

  // Valid deposit request by Alice
  await assertSucceeds(
    aliceDb.collection("wallet_requests").doc("req_dep_1").set({
      userId: ALICE_UID,
      userName: "Alice Nova",
      userEmail: "alice@example.com",
      type: "DEPOSIT",
      method: "ZainCash",
      amount: 25000,
      accountNumber: "07801234567",
      note: "ZainCash ref #991",
      status: "PENDING",
      createdAt: now,
      updatedAt: now,
    })
  );

  // Reject user trying to self-approve or under minimum 5,000 IQD
  await assertFails(
    aliceDb.collection("wallet_requests").doc("req_dep_bad").set({
      userId: ALICE_UID,
      userName: "Alice Nova",
      userEmail: "alice@example.com",
      type: "DEPOSIT",
      method: "ZainCash",
      amount: 1000,
      accountNumber: "07801234567",
      note: "",
      status: "APPROVED",
      createdAt: now,
      updatedAt: now,
    })
  );

  // Filtered owner list succeeds; unfiltered list fails for normal player
  await assertSucceeds(
    aliceDb.collection("wallet_requests").where("userId", "==", ALICE_UID).get()
  );
  await assertFails(bobDb.collection("wallet_requests").get());
  await assertFails(bobDb.collection("wallet_requests").doc("req_dep_1").get());

  // Admin can list and approve
  await assertSucceeds(adminDb.collection("wallet_requests").get());
  await assertSucceeds(
    adminDb.collection("wallet_requests").doc("req_dep_1").update({
      status: "APPROVED",
      updatedAt: new Date(Date.now() - 500),
    })
  );
});
