import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  setPersistence,
  browserLocalPersistence,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js';
import {
  getFirestore,
  doc,
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  getDoc,
  setDoc,
  updateDoc,
  runTransaction,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js';
import { KenoStudioRenderer } from './keno-studio.js';

// Shared Firebase Project & Named Firestore Database (synced 1:1 with NovaKeno Android!)
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyAf9mQBCfIHebfTYDw15zVCxwosoHyy3ck',
  authDomain: 'gen-lang-client-0573799413.firebaseapp.com',
  projectId: 'gen-lang-client-0573799413',
  storageBucket: 'gen-lang-client-0573799413.firebasestorage.app',
  messagingSenderId: '197618615495',
  appId: '1:197618615495:android:d64f3b061560bbb9adeae2'
};
const FIRESTORE_DB_ID = 'ai-studio-android-novakeno-7555865c-4673-42f0-989a-4a9311007d84';
const BOOTSTRAP_ADMIN_EMAIL = 'rayanitawfiq@gmail.com';
const MIN_STAKE_IQD = 1000;
const MAX_STAKE_IQD = 1850000;

const SYSTEM_ODDS = {
  1: { 1: 3.8 },
  2: { 1: 1, 2: 10 },
  3: { 2: 2, 3: 45 },
  4: { 2: 1, 3: 10, 4: 80 },
  5: { 2: 1, 3: 3, 4: 30, 5: 120 },
  6: { 3: 2, 4: 15, 5: 60, 6: 500 },
  7: { 0: 1, 3: 2, 4: 4, 5: 20, 6: 80, 7: 1000 },
  8: { 0: 1, 4: 5, 5: 15, 6: 50, 7: 200, 8: 2000 },
  9: { 0: 2, 4: 2, 5: 10, 6: 25, 7: 125, 8: 1000, 9: 5000 },
  10: { 0: 2, 5: 5, 6: 30, 7: 100, 8: 300, 9: 2000, 10: 10000 }
};
const ALL_IN_ODDS = { 1: 3.8, 2: 15, 3: 68, 4: 310, 5: 1473, 6: 7365, 7: 38930, 8: 218600, 9: 500000, 10: 1000000 };
const NONE_IN_ODDS = { 1: 1.27, 2: 1.7, 3: 2.28, 4: 3.08, 5: 4.18, 6: 5.7, 7: 7.81, 8: 10, 9: 14, 10: 20 };

const app = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(app);
setPersistence(auth, browserLocalPersistence).catch(() => {});
const db = getFirestore(app, FIRESTORE_DB_ID);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

const state = {
  user: null,
  profile: null,
  isAdmin: false,
  tickets: [],
  rounds: [],
  config: { roundDurationSeconds: 180, happyHourMultiplier: 1.0, autoDrawEnabled: true, maintenanceMode: false },
  globalRoundNumber: 839859,
  drawingRoundNumber: null,
  secondsRemaining: 180,
  selectedNumbers: new Set([6, 7, 67, 77]),
  randomCount: 5,
  betType: 'SYSTEM',
  stake: 1000,
  stagedDrafts: [],
  oneClickBet: false,
  isDrawing: false,
  revealedBalls: [],
  outcomeTab: 'table',
  historyTab: 'bets',
  showTop3: false,
  zoomCam: false,
  pendingSignupName: null,
  pendingPromoCode: null,
  unsubs: []
};

let studioRenderer = null;
let lastObservedRound = null;

function formatIqd(amount) {
  return `${Number(amount || 0).toLocaleString('en-US')} IQD`;
}

function drawTwentyInOrder() {
  const pool = Array.from({ length: 80 }, (_, i) => i + 1);
  const out = [];
  for (let i = 0; i < 20; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    out.push(pool.splice(idx, 1)[0]);
  }
  return out;
}

function maxMultiplierFor(picksCount, betType, boost = 1) {
  let base = 0;
  if (betType === 'SYSTEM') base = Math.max(0, ...Object.values(SYSTEM_ODDS[picksCount] || { 0: 0 }));
  else if (betType === 'ALL_IN') base = ALL_IN_ODDS[picksCount] || 0;
  else base = NONE_IN_ODDS[picksCount] || 0;
  return Math.round(Math.min(1000000, base * boost) * 100) / 100;
}

function calcMultiplier(picksCount, hits, betType, boost = 1, finished = true) {
  let base = 0;
  if (betType === 'SYSTEM') base = (SYSTEM_ODDS[picksCount] && SYSTEM_ODDS[picksCount][hits]) || 0;
  else if (betType === 'ALL_IN') base = hits === picksCount ? (ALL_IN_ODDS[picksCount] || 0) : 0;
  else base = finished && hits === 0 ? (NONE_IN_ODDS[picksCount] || 0) : 0;
  return Math.round(Math.min(1000000, base * boost) * 100) / 100;
}

function setBanner(msg) {
  const el = document.getElementById('arena-status-banner');
  if (!msg) {
    el.classList.add('hidden');
    el.textContent = '';
  } else {
    el.textContent = msg;
    el.classList.remove('hidden');
  }
}

// --- AUTH FLOW & FIRST SCREEN ACTIONS ---
function switchAuthTab(target) {
  document.querySelectorAll('[data-auth-tab]').forEach((b) => {
    b.classList.toggle('active', b.dataset.authTab === target);
  });
  ['signin', 'signup', 'recovery'].forEach((p) => {
    document.getElementById(`auth-panel-${p}`).classList.toggle('hidden', p !== target);
  });
  const errBox = document.getElementById('auth-error-box');
  if (errBox) errBox.classList.add('hidden');
}

function focusAuthCard(tab) {
  switchAuthTab(tab);
  const card = document.getElementById('auth-card-section');
  if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

document.querySelectorAll('[data-auth-tab]').forEach((btn) => {
  btn.addEventListener('click', () => switchAuthTab(btn.dataset.authTab));
});

document.getElementById('btn-top-signin')?.addEventListener('click', () => focusAuthCard('signin'));
document.getElementById('btn-top-signup')?.addEventListener('click', () => focusAuthCard('signup'));
document.getElementById('btn-hero-claim-bonus')?.addEventListener('click', () => focusAuthCard('signup'));
document.getElementById('btn-switch-to-signup')?.addEventListener('click', () => switchAuthTab('signup'));
document.getElementById('btn-top-google')?.addEventListener('click', () => handleGoogleLogin(false));
document.getElementById('btn-hero-play-google')?.addEventListener('click', () => handleGoogleLogin(false));
document.getElementById('btn-google-switch')?.addEventListener('click', () => handleGoogleLogin(false));

function formatAuthError(err) {
  const code = err?.code || '';
  if (code === 'auth/unauthorized-domain') {
    const host = window.location.hostname || 'your-github-domain';
    return `Domain "${host}" is not yet authorized in Firebase Auth. Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before completing.';
  }
  return err?.message || 'Sign-in failed. Please try again.';
}

async function handleGoogleLogin(isSignup = false) {
  const errBox = document.getElementById('auth-error-box');
  errBox.classList.add('hidden');
  if (isSignup) {
    state.pendingSignupName = document.getElementById('signup-nickname').value.trim() || null;
    state.pendingPromoCode = document.getElementById('signup-promo').value.trim().toUpperCase() || null;
  } else {
    state.pendingSignupName = null;
    state.pendingPromoCode = null;
  }

  try {
    sessionStorage.setItem('novakeno_pending_name', state.pendingSignupName || '');
    sessionStorage.setItem('novakeno_pending_promo', state.pendingPromoCode || '');
  } catch (_) {}

  try {
    await signInWithPopup(auth, googleProvider);
  } catch (err) {
    if (err?.code === 'auth/popup-blocked' || err?.code === 'auth/operation-not-supported-in-this-environment') {
      try {
        await signInWithRedirect(auth, googleProvider);
      } catch (redirErr) {
        errBox.textContent = formatAuthError(redirErr);
        errBox.classList.remove('hidden');
      }
    } else {
      errBox.textContent = formatAuthError(err);
      errBox.classList.remove('hidden');
    }
  }
}

document.getElementById('btn-google-signin').addEventListener('click', () => handleGoogleLogin(false));
document.getElementById('btn-google-signup').addEventListener('click', () => handleGoogleLogin(true));

getRedirectResult(auth)
  .then(() => {
    try {
      const savedName = sessionStorage.getItem('novakeno_pending_name');
      const savedPromo = sessionStorage.getItem('novakeno_pending_promo');
      if (savedName) state.pendingSignupName = savedName;
      if (savedPromo) state.pendingPromoCode = savedPromo;
    } catch (_) {}
  })
  .catch((err) => {
    const errBox = document.getElementById('auth-error-box');
    if (errBox && err) {
      errBox.textContent = formatAuthError(err);
      errBox.classList.remove('hidden');
    }
  });

// --- TERMS & CONDITIONS / PRIVACY POLICY MODAL ---
function openLegalModal(type) {
  const modal = document.getElementById('legal-modal');
  const titleEl = document.getElementById('legal-modal-title');
  const bodyEl = document.getElementById('legal-modal-body');
  if (!modal || !titleEl || !bodyEl) return;

  if (type === 'terms') {
    titleEl.textContent = 'NovaKeno Terms & Conditions';
    bodyEl.innerHTML = `
      <h4 style="color:#ff8a80">1. STRICT 18+ AGE REQUIREMENT</h4>
      <p>Access to NovaKeno website and mobile app is strictly forbidden to anyone under 18 years of age. By signing in or creating an account, you confirm you are at least 18 years old.</p>
      <h4>2. REAL KENO WAGERING &amp; WINNING PAYOUTS</h4>
      <p>NovaKeno is a live 80-ball Keno game where players place bets in IQD (minimum 1,000 IQD per set, up to 1,850,000 IQD) and win IQD payouts based on matched numbers and official round odds (up to 10,000x). All draws run synchronously across web and Android.</p>
      <h4 style="color:#30d158">3. RESPONSIBLE GAMING &amp; FAIR PLAY</h4>
      <p>Only wager amounts you can afford. Automated bots, multi-account abuse, or tampering with live round settlements results in permanent account suspension.</p>
      <h4 style="color:#ffffff">4. INTELLECTUAL PROPERTY</h4>
      <p>© 2026 NovaKeno. All Rights Reserved. All studio visuals, odds tables, and software are protected.</p>
    `;
  } else {
    titleEl.textContent = 'NovaKeno Privacy Policy';
    bodyEl.innerHTML = `
      <h4 style="color:#64d2ff">1. INFORMATION WE COLLECT</h4>
      <p>When you sign in or create an account with Google, NovaKeno receives your verified Google user ID, email address, display name, and avatar URL via Firebase Authentication.</p>
      <h4 style="color:#30d158">2. HOW WE USE YOUR DATA</h4>
      <p>Your profile, IQD balance, active Keno sets, ticket history, and promo redemptions are securely stored in Google Cloud Firestore and synchronized between the NovaKeno Android app and website.</p>
      <h4>3. SECURITY &amp; NO PASSWORD STORAGE</h4>
      <p>NovaKeno never collects or stores your Google password. All authentication tokens are encrypted and verified directly by Google Identity &amp; Firebase.</p>
      <h4 style="color:#ff8a80">4. UNDER-18 PROTECTION</h4>
      <p>Users under 18 are strictly prohibited. Accounts identified as belonging to minors are immediately restricted and removed.</p>
      <p>© 2026 NovaKeno. All Rights Reserved.</p>
    `;
  }
  modal.classList.remove('hidden');
}

document.getElementById('btn-open-terms')?.addEventListener('click', () => openLegalModal('terms'));
document.getElementById('btn-open-privacy')?.addEventListener('click', () => openLegalModal('privacy'));
document.getElementById('btn-close-legal')?.addEventListener('click', () => document.getElementById('legal-modal')?.classList.add('hidden'));
document.getElementById('btn-accept-legal')?.addEventListener('click', () => document.getElementById('legal-modal')?.classList.add('hidden'));

onAuthStateChanged(auth, async (user) => {
  state.unsubs.forEach((u) => u());
  state.unsubs = [];
  state.user = user;

  const authView = document.getElementById('auth-view');
  const shellView = document.getElementById('shell-view');

  if (!user) {
    authView.classList.remove('hidden');
    shellView.classList.add('hidden');
    return;
  }

  authView.classList.add('hidden');
  shellView.classList.remove('hidden');

  if (!studioRenderer) {
    studioRenderer = new KenoStudioRenderer(document.getElementById('keno-studio-canvas'));
  }

  await ensureUserProfile(user);
  attachListeners(user);
});

async function ensureUserProfile(user) {
  const ref = doc(db, 'users', user.uid);
  const snap = await getDoc(ref);
  const isBootAdmin = (user.email || '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;
  if (!snap.exists()) {
    await setDoc(ref, {
      userId: user.uid,
      displayName: state.pendingSignupName || user.displayName || 'Nova Player',
      email: user.email || '',
      avatarUrl: user.photoURL || null,
      role: isBootAdmin ? 'admin' : 'player',
      status: 'active',
      balance: 25000,
      totalWagered: 0,
      totalWon: 0,
      gamesPlayed: 0,
      gamesWon: 0,
      bestMultiplier: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }
  if (isBootAdmin) {
    state.isAdmin = true;
    await setDoc(doc(db, 'admin_users', user.uid), {
      userId: user.uid,
      email: user.email || '',
      createdAt: serverTimestamp()
    }, { merge: true }).catch(() => {});
  }
  if (state.pendingPromoCode) {
    const code = state.pendingPromoCode;
    state.pendingPromoCode = null;
    try {
      await redeemPromoInternal(user.uid, code);
      setBanner(`Welcome bonus added via ${code}!`);
    } catch (_) {}
  }
}

async function redeemPromoInternal(uid, code) {
  const pRef = doc(db, 'promo_codes', code);
  const rRef = doc(db, 'promo_codes', code, 'redemptions', uid);
  const uRef = doc(db, 'users', uid);
  return runTransaction(db, async (tx) => {
    const pSnap = await tx.get(pRef);
    if (!pSnap.exists() || !pSnap.data().active) throw new Error('Invalid or inactive promo code');
    const rSnap = await tx.get(rRef);
    if (rSnap.exists()) throw new Error('Already redeemed');
    const pData = pSnap.data();
    if (pData.usedCount >= pData.maxUses) throw new Error('Promo usage limit reached');
    const uSnap = await tx.get(uRef);
    tx.set(rRef, { userId: uid, code, rewardCoins: pData.rewardCoins, createdAt: serverTimestamp() });
    tx.update(pRef, { usedCount: pData.usedCount + 1, updatedAt: serverTimestamp() });
    tx.update(uRef, { balance: (uSnap.data().balance || 0) + pData.rewardCoins, updatedAt: serverTimestamp() });
    return pData.rewardCoins;
  });
}

function attachListeners(user) {
  state.unsubs.push(
    onSnapshot(doc(db, 'users', user.uid), (snap) => {
      if (snap.exists()) {
        state.profile = snap.data();
        state.isAdmin = state.profile.role === 'admin' || (user.email || '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;
        document.getElementById('nav-tab-admin').classList.toggle('hidden', !state.isAdmin);
        renderAll();
      }
    })
  );

  state.unsubs.push(
    onSnapshot(
      query(collection(db, 'keno_tickets'), where('userId', '==', user.uid), orderBy('createdAt', 'desc'), limit(50)),
      (snap) => {
        state.tickets = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        renderAll();
      }
    )
  );

  state.unsubs.push(
    onSnapshot(
      query(collection(db, 'keno_rounds'), orderBy('roundNumber', 'desc'), limit(15)),
      (snap) => {
        state.rounds = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        renderAll();
      }
    )
  );

  state.unsubs.push(
    onSnapshot(doc(db, 'app_config', 'live_settings'), (snap) => {
      if (snap.exists()) {
        state.config = { ...state.config, ...snap.data() };
        renderAll();
      }
    })
  );

  if ((user.email || '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL) {
    state.unsubs.push(
      onSnapshot(query(collection(db, 'users'), limit(50)), (snap) => {
        const listEl = document.getElementById('admin-users-list');
        listEl.innerHTML = snap.docs.map((d) => {
          const u = d.data();
          return `
            <div class="ledger-card">
              <div class="card-header-row">
                <strong>${u.displayName || 'Player'}</strong>
                <span class="gold-label">${formatIqd(u.balance)}</span>
              </div>
              <div class="muted-small">${u.email || ''} • Games: ${u.gamesPlayed || 0}</div>
              <div style="margin-top:8px;">
                <button class="pill-chip emerald" data-grant-uid="${u.userId}" data-grant-bal="${u.balance}">+5,000 IQD</button>
              </div>
            </div>
          `;
        }).join('');
        document.querySelectorAll('[data-grant-uid]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const uid = btn.dataset.grantUid;
            const bal = Number(btn.dataset.grantBal || 0);
            await updateDoc(doc(db, 'users', uid), { balance: bal + 5000, updatedAt: serverTimestamp() });
            setBanner('Granted +5,000 IQD');
          });
        });
      })
    );
  }
}

// --- SYNCHRONIZED 3-MINUTE GLOBAL CLOCK ---
setInterval(() => {
  if (!state.user) return;
  const dur = Math.max(30, Math.min(300, state.config.roundDurationSeconds || 180));
  const nowSec = Math.floor(Date.now() / 1000);
  const roundNum = Math.floor(nowSec / dur) + 839850;
  const rem = dur - (nowSec % dur);

  const prev = lastObservedRound;
  lastObservedRound = roundNum;
  state.globalRoundNumber = roundNum;
  state.secondsRemaining = rem;

  const mins = String(Math.floor(rem / 60)).padStart(2, '0');
  const secs = String(rem % 60).padStart(2, '0');
  document.getElementById('countdown-text').textContent = `${mins}:${secs}`;
  document.getElementById('studio-round-pill').textContent = `KENO KN${state.drawingRoundNumber || roundNum}`;

  if (prev !== null && roundNum !== prev && state.config.autoDrawEnabled && !state.config.maintenanceMode && !state.isDrawing) {
    runSynchronizedLiveDraw(prev);
  }
}, 1000);

async function runSynchronizedLiveDraw(targetRound) {
  if (state.isDrawing || !state.user) return;
  state.isDrawing = true;
  state.drawingRoundNumber = targetRound;
  state.revealedBalls = [];
  setBanner(`Round KN${targetRound} Live Draw started!`);
  renderStudioAndActiveSets();

  const roundRef = doc(db, 'keno_rounds', `round_${targetRound}`);
  try {
    const roundData = await runTransaction(db, async (tx) => {
      const snap = await tx.get(roundRef);
      if (snap.exists()) return snap.data();
      const drawn = drawTwentyInOrder();
      const created = {
        roundNumber: targetRound,
        drawnNumbers: drawn,
        status: 'COMPLETED',
        boostMultiplier: state.config.happyHourMultiplier || 1.0,
        totalPool: 0,
        createdByUid: state.user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      tx.set(roundRef, created);
      return created;
    });

    const balls = roundData.drawnNumbers || [];
    for (const ball of balls) {
      state.revealedBalls.push(ball);
      renderStudioAndActiveSets();
      renderKenoGrid();
      await new Promise((r) => setTimeout(r, 2700));
    }

    await settlePendingTickets(targetRound, balls, roundData.boostMultiplier || 1.0);
  } catch (e) {
    setBanner(e.message || 'Live draw sync error');
  } finally {
    state.isDrawing = false;
    renderStudioAndActiveSets();
  }
}

async function settlePendingTickets(roundNum, balls, boost) {
  if (!state.user || !state.profile) return;
  const pending = state.tickets.filter((t) => t.roundNumber === roundNum && t.status === 'PENDING');
  if (pending.length === 0) return;

  const ballSet = new Set(balls);
  let totalPayout = 0;
  let wins = 0;
  let bestMult = state.profile.bestMultiplier || 0;

  await runTransaction(db, async (tx) => {
    const userRef = doc(db, 'users', state.user.uid);
    const uSnap = await tx.get(userRef);
    const curBal = uSnap.data()?.balance || 0;

    for (const t of pending) {
      const tRef = doc(db, 'keno_tickets', t.id);
      const tSnap = await tx.get(tRef);
      if (!tSnap.exists() || tSnap.data().status !== 'PENDING') continue;

      const matched = t.selectedNumbers.filter((n) => ballSet.has(n));
      const mult = calcMultiplier(t.selectedNumbers.length, matched.length, t.betType || 'SYSTEM', boost, true);
      const payout = mult > 0 ? Math.round(t.stake * mult) : 0;
      totalPayout += payout;
      if (payout > 0) wins++;
      if (mult > bestMult) bestMult = mult;

      tx.update(tRef, {
        drawnNumbers: balls,
        matchedNumbers: matched,
        multiplier: mult,
        payout,
        status: 'SETTLED',
        updatedAt: serverTimestamp()
      });
    }

    tx.update(userRef, {
      balance: curBal + totalPayout,
      totalWon: (uSnap.data()?.totalWon || 0) + totalPayout,
      gamesWon: (uSnap.data()?.gamesWon || 0) + wins,
      bestMultiplier: bestMult,
      updatedAt: serverTimestamp()
    });
  });

  if (totalPayout > 0) setBanner(`Round KN${roundNum} Won ${formatIqd(totalPayout)}!`);
}

// --- MULTI-SET BETTING ---
async function placeDrafts(drafts) {
  if (!state.profile || drafts.length === 0) return;
  const totalStake = drafts.reduce((s, d) => s + d.stake, 0);
  if (state.profile.balance < totalStake) {
    setBanner(`Insufficient balance (Need ${formatIqd(totalStake)}).`);
    return;
  }

  try {
    await runTransaction(db, async (tx) => {
      const uRef = doc(db, 'users', state.user.uid);
      const uSnap = await tx.get(uRef);
      const bal = uSnap.data().balance;
      if (bal < totalStake) throw new Error('Insufficient IQD balance');

      tx.update(uRef, {
        balance: bal - totalStake,
        totalWagered: (uSnap.data().totalWagered || 0) + totalStake,
        gamesPlayed: (uSnap.data().gamesPlayed || 0) + drafts.length,
        updatedAt: serverTimestamp()
      });

      drafts.forEach((d) => {
        const tRef = doc(collection(db, 'keno_tickets'));
        tx.set(tRef, {
          userId: state.user.uid,
          roundNumber: state.globalRoundNumber,
          selectedNumbers: d.selectedNumbers,
          drawnNumbers: [],
          matchedNumbers: [],
          stake: d.stake,
          multiplier: d.maxMultiplier,
          betType: d.betType,
          payout: 0,
          status: 'PENDING',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      });
    });
    state.stagedDrafts = [];
    document.getElementById('bet-slip-modal').classList.add('hidden');
    setBanner(`${drafts.length} set(s) locked for Round KN${state.globalRoundNumber}!`);
    renderAll();
  } catch (e) {
    setBanner(e.message || 'Bet failed');
  }
}

// --- RENDERERS ---
function renderAll() {
  if (!state.profile) return;
  document.getElementById('arena-balance').textContent = formatIqd(state.profile.balance);
  renderStudioAndActiveSets();
  renderKenoGrid();
  renderBetSlipControls();
  renderOutcomeSection();
  renderHistorySection();
  renderDashboard();
}

function renderStudioAndActiveSets() {
  const phasePill = document.getElementById('studio-phase-pill');
  const titleEl = document.getElementById('result-card-title');
  const totalEl = document.getElementById('result-card-total');
  const ballBox = document.getElementById('twenty-ball-box');

  const displayBalls = state.revealedBalls.length > 0 ? state.revealedBalls : (state.rounds[0]?.drawnNumbers || []);
  titleEl.textContent = state.isDrawing ? `LIVE DRAW • KN${state.drawingRoundNumber}` : 'LAST GAME RESULT';
  phasePill.textContent = state.isDrawing ? 'DRAWING IN PROGRESS' : 'PLACE YOUR BETS';
  totalEl.textContent = `TOTAL ${displayBalls.reduce((a, b) => a + b, 0)}`;

  if (studioRenderer) {
    studioRenderer.setState({
      revealedBalls: state.revealedBalls,
      isDrawing: state.isDrawing,
      zoomMode: state.zoomCam
    });
  }

  ballBox.innerHTML = '';
  for (let i = 0; i < 20; i++) {
    const b = displayBalls[i];
    const div = document.createElement('div');
    if (b != null) {
      const cIdx = Math.floor(Math.max(0, Math.min(79, b - 1)) / 10);
      div.className = `studio-ball c${cIdx}${state.selectedNumbers.has(b) ? ' hit' : ''}`;
      div.innerHTML = `<span>${b}</span>`;
    } else {
      div.className = 'studio-ball empty';
    }
    ballBox.appendChild(div);
  }

  // Top 3 Wins
  const top3El = document.getElementById('top3-wins-box');
  const topWins = state.tickets.filter((t) => t.payout > 0).sort((a, b) => b.payout - a.payout).slice(0, 3);
  top3El.innerHTML = topWins.length
    ? topWins.map((w, i) => `<div class="top3-row"><span class="medal" style="background:${['#ffd60a', '#d1d5db', '#d97736'][i]}">${i + 1}</span><span>${formatIqd(w.payout)}</span></div>`).join('')
    : '<p class="panel-copy">No wins recorded yet.</p>';

  // Active sets auto-sorted by luck!
  const targetRound = state.drawingRoundNumber || state.globalRoundNumber;
  const active = state.tickets.filter((t) => t.roundNumber === targetRound);
  const panel = document.getElementById('active-sets-panel');
  if (active.length === 0) {
    panel.classList.add('hidden');
    return;
  }
  panel.classList.remove('hidden');
  document.getElementById('active-sets-title').textContent = `★ MY ACTIVE SETS (${active.length}) • AUTO-SORTED BY LUCK`;

  const drawnSet = new Set(state.revealedBalls);
  const evaluated = active.map((t) => {
    const hits = t.selectedNumbers.filter((n) => drawnSet.has(n));
    const mult = t.status === 'SETTLED' ? t.multiplier : calcMultiplier(t.selectedNumbers.length, hits.length, t.betType, state.config.happyHourMultiplier, state.revealedBalls.length >= 20);
    const pay = t.status === 'SETTLED' ? t.payout : Math.round(t.stake * mult);
    const score = pay * 10 + hits.length * 1000 + (hits.length / Math.max(1, t.selectedNumbers.length)) * 500;
    return { t, hits, mult, pay, score };
  }).sort((a, b) => b.score - a.score);

  document.getElementById('active-sets-list').innerHTML = evaluated.map((e, idx) => `
    <div class="active-set-card ${idx === 0 && (e.hits.length > 0 || e.pay > 0) ? 'top-lucky' : ''}">
      <div class="card-header-row">
        <strong>#${idx + 1} • ${e.t.betType} (${formatIqd(e.t.stake)})</strong>
        <span class="${e.pay > 0 ? 'emerald-text' : 'gold-label'}">${e.pay > 0 ? `WIN ${formatIqd(e.pay)}` : `Hits: ${e.hits.length}/${e.t.selectedNumbers.length}`}</span>
      </div>
      <div class="mini-nums-row">
        ${e.t.selectedNumbers.map((n) => `<span class="mini-num ${drawnSet.has(n) ? 'hit' : ''}">${n}</span>`).join('')}
      </div>
    </div>
  `).join('');
}

function renderKenoGrid() {
  const container = document.getElementById('keno-grid-container');
  container.innerHTML = '';
  const drawnSet = new Set(state.revealedBalls);

  for (let r = 0; r < 8; r++) {
    const rowDiv = document.createElement('div');
    rowDiv.className = 'keno-row';
    const colorClass = `r${r}`;

    for (let c = 1; c <= 10; c++) {
      const n = r * 10 + c;
      const isSel = state.selectedNumbers.has(n);
      const isDrawn = drawnSet.has(n);
      const btn = document.createElement('button');
      btn.className = `keno-cell ${colorClass}${isSel && isDrawn ? ' hit' : isSel ? ' selected' : isDrawn ? ' drawn' : ''}`;
      btn.textContent = String(n);
      btn.addEventListener('click', () => {
        if (state.selectedNumbers.has(n)) state.selectedNumbers.delete(n);
        else if (state.selectedNumbers.size < 10) state.selectedNumbers.add(n);
        else setBanner('Maximum 10 numbers per set');
        renderKenoGrid();
        renderBetSlipControls();
      });
      rowDiv.appendChild(btn);
    }

    const rowBtn = document.createElement('button');
    rowBtn.className = 'row-circle-btn';
    rowBtn.innerHTML = '<span></span>';
    rowBtn.addEventListener('click', () => {
      const rowNums = Array.from({ length: 10 }, (_, idx) => r * 10 + idx + 1);
      const allIn = rowNums.every((n) => state.selectedNumbers.has(n));
      if (allIn) rowNums.forEach((n) => state.selectedNumbers.delete(n));
      else rowNums.forEach((n) => { if (state.selectedNumbers.size < 10) state.selectedNumbers.add(n); });
      renderKenoGrid();
      renderBetSlipControls();
    });
    rowDiv.appendChild(rowBtn);
    container.appendChild(rowDiv);
  }
}

function renderBetSlipControls() {
  const confirmBtn = document.getElementById('btn-confirm-set');
  confirmBtn.textContent = state.oneClickBet ? `BET (${formatIqd(state.stake)})` : `CONFIRM (${state.selectedNumbers.size})`;

  const slipChip = document.getElementById('btn-open-slip-chip');
  slipChip.classList.toggle('hidden', state.stagedDrafts.length === 0);
  slipChip.textContent = `SLIP (${state.stagedDrafts.length})`;

  document.getElementById('slip-title').textContent = `BET SLIP (${state.stagedDrafts.length} SETS)`;
  document.getElementById('slip-stake-display').textContent = formatIqd(state.stake);
  const total = state.stagedDrafts.reduce((s, d) => s + d.stake, 0);
  const maxWin = state.stagedDrafts.reduce((s, d) => s + Math.round(d.stake * d.maxMultiplier), 0);
  document.getElementById('slip-total-stake').textContent = `Total Stake: ${formatIqd(total)}`;
  document.getElementById('slip-max-win').textContent = `Max Win: ${formatIqd(maxWin)}`;

  document.getElementById('staged-drafts-list').innerHTML = state.stagedDrafts.map((d) => `
    <div class="staged-draft">
      <div>
        <div class="gold-label">Accepted on Round KN${state.globalRoundNumber}</div>
        <div><strong>${d.betType}: ${d.selectedNumbers.join(', ')}</strong></div>
        <div class="emerald-small">${formatIqd(d.stake)} • Max x${d.maxMultiplier}</div>
      </div>
      <button class="close-btn" data-remove-draft="${d.id}">✕</button>
    </div>
  `).join('');

  document.querySelectorAll('[data-remove-draft]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.stagedDrafts = state.stagedDrafts.filter((d) => d.id !== btn.dataset.removeDraft);
      if (state.stagedDrafts.length === 0) document.getElementById('bet-slip-modal').classList.add('hidden');
      renderBetSlipControls();
    });
  });
}

function renderOutcomeSection() {
  const el = document.getElementById('outcome-content');
  if (state.outcomeTab === 'table') {
    let html = '<div class="odds-grid-table">';
    html += `<div class="odds-row"><span></span>${Array.from({ length: 10 }, (_, i) => `<span style="text-align:center">${i + 1}</span>`).join('')}</div>`;
    for (let hits = 0; hits <= 10; hits++) {
      html += `<div class="odds-row"><span>${hits}</span>`;
      for (let picks = 1; picks <= 10; picks++) {
        const m = SYSTEM_ODDS[picks]?.[hits];
        const cls = m == null ? '' : hits % 2 === 1 ? 'gold' : 'gray';
        html += `<div class="odds-cell ${cls}">${m ?? ''}</div>`;
      }
      html += '</div>';
    }
    el.innerHTML = html + '</div>';
  } else if (state.outcomeTab === 'odds') {
    el.innerHTML = Array.from({ length: 10 }, (_, i) => i + 1).map((n) => `
      <div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid #262a34;font-size:12px;">
        <strong>${n} Balls</strong>
        <span class="gold-label">ALL: ${ALL_IN_ODDS[n]}x</span>
        <span class="emerald-text">NONE: ${NONE_IN_ODDS[n]}x</span>
      </div>
    `).join('');
  } else {
    const freq = {};
    state.rounds.forEach((r) => (r.drawnNumbers || []).forEach((n) => { freq[n] = (freq[n] || 0) + 1; }));
    const top = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 10);
    el.innerHTML = top.length
      ? `<div class="mini-nums-row">${top.map(([n, c]) => `<span class="mini-num hit">${n} (${c}x)</span>`).join('')}</div>`
      : '<p class="panel-copy">Play or wait for 1+ live round to populate stats.</p>';
  }
}

function renderHistorySection() {
  const el = document.getElementById('history-content');
  if (state.historyTab === 'bets') {
    el.innerHTML = state.tickets.length
      ? state.tickets.slice(0, 10).map((t) => `
        <div class="ledger-card">
          <div class="card-header-row">
            <span>KENO KN${t.roundNumber}</span>
            <strong class="${t.payout > 0 ? 'emerald-text' : ''}">${t.status === 'PENDING' ? 'PENDING' : formatIqd(t.payout)}</strong>
          </div>
          <div class="muted-small">${t.selectedNumbers.join(', ')} • ${formatIqd(t.stake)}</div>
        </div>
      `).join('')
      : '<p class="panel-copy">No bets placed yet (min 1,000 IQD).</p>';
  } else if (state.historyTab === 'results') {
    el.innerHTML = state.rounds.slice(0, 6).map((r) => `
      <div class="ledger-card">
        <div class="card-header-row"><strong>KN${r.roundNumber}</strong><span class="gold-label">TOTAL ${(r.drawnNumbers || []).reduce((a, b) => a + b, 0)}</span></div>
        <div class="mini-nums-row">${(r.drawnNumbers || []).map((n) => `<span class="mini-num">${n}</span>`).join('')}</div>
      </div>
    `).join('');
  } else {
    const wins = state.tickets.filter((t) => t.payout > 0).sort((a, b) => b.payout - a.payout).slice(0, 3);
    el.innerHTML = wins.length
      ? wins.map((w) => `<div class="ledger-card"><strong class="emerald-text">${formatIqd(w.payout)}</strong> • KN${w.roundNumber}</div>`).join('')
      : '<p class="panel-copy">No wins yet.</p>';
  }
}

function renderDashboard() {
  if (!state.profile) return;
  const p = state.profile;
  document.getElementById('dash-name').textContent = p.displayName || 'Nova Player';
  document.getElementById('dash-email').textContent = p.email || '';
  document.getElementById('dash-role-badge').textContent = state.isAdmin ? 'ADMIN PRO' : 'PRO PLAYER';
  document.getElementById('dash-balance').textContent = formatIqd(p.balance);
  const wr = p.gamesPlayed > 0 ? Math.round((p.gamesWon * 100) / p.gamesPlayed) : 0;
  document.getElementById('dash-winrate').textContent = `${wr}%`;
  document.getElementById('dash-bestmult').textContent = `${p.bestMultiplier || 0}x`;
  const net = (p.totalWon || 0) - (p.totalWagered || 0);
  document.getElementById('dash-net').textContent = net >= 0 ? `+${formatIqd(net)}` : `-${formatIqd(-net)}`;
  const ledgerEl = document.getElementById('dash-ledger');
  ledgerEl.innerHTML = state.tickets.length
    ? state.tickets.slice(0, 20).map((t) => `
      <div class="ledger-card">
        <div class="card-header-row">
          <strong>KN${t.roundNumber} • ${t.betType}</strong>
          <span class="${t.payout > 0 ? 'emerald-text' : 'gold-label'}">${t.status === 'PENDING' ? 'PENDING' : t.payout > 0 ? `+${formatIqd(t.payout)}` : `-${formatIqd(t.stake)}`}</span>
        </div>
        <div class="muted-small">${t.selectedNumbers.join(', ')} • Hits: ${(t.matchedNumbers || []).length}/${t.selectedNumbers.length}</div>
      </div>
    `).join('')
    : '<p class="panel-copy">No Keno tickets yet.</p>';
}

// --- EVENT WIRING ---
document.querySelectorAll('[data-nav]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-nav]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const tab = btn.dataset.nav;
    ['arena', 'dashboard', 'admin'].forEach((t) => document.getElementById(`tab-${t}`).classList.toggle('hidden', t !== tab));
  });
});

document.getElementById('btn-toggle-zoom').addEventListener('click', () => {
  state.zoomCam = !state.zoomCam;
  renderStudioAndActiveSets();
});
document.getElementById('dot-balls').addEventListener('click', () => {
  state.showTop3 = false;
  document.getElementById('twenty-ball-box').classList.remove('hidden');
  document.getElementById('top3-wins-box').classList.add('hidden');
});
document.getElementById('dot-top3').addEventListener('click', () => {
  state.showTop3 = true;
  document.getElementById('twenty-ball-box').classList.add('hidden');
  document.getElementById('top3-wins-box').classList.remove('hidden');
});

document.getElementById('btn-trigger-draw').addEventListener('click', () => runSynchronizedLiveDraw(state.globalRoundNumber));
document.getElementById('bet-type-select').addEventListener('change', (e) => { state.betType = e.target.value; });
document.getElementById('random-count-select').addEventListener('change', (e) => {
  state.randomCount = Number(e.target.value);
  document.getElementById('badge-random-count').textContent = String(state.randomCount);
});
document.getElementById('btn-quick-random').addEventListener('click', () => {
  const pool = Array.from({ length: 80 }, (_, i) => i + 1);
  state.selectedNumbers = new Set();
  for (let i = 0; i < state.randomCount; i++) {
    state.selectedNumbers.add(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  renderKenoGrid();
  renderBetSlipControls();
});
document.getElementById('btn-quick-perimeter').addEventListener('click', () => {
  const border = Array.from({ length: 80 }, (_, i) => i + 1).filter((n) => {
    const r = Math.floor((n - 1) / 10); const c = (n - 1) % 10;
    return r === 0 || r === 7 || c === 0 || c === 9;
  });
  state.selectedNumbers = new Set(border.sort(() => Math.random() - 0.5).slice(0, state.randomCount));
  renderKenoGrid();
  renderBetSlipControls();
});
document.getElementById('btn-quick-center').addEventListener('click', () => {
  const center = Array.from({ length: 80 }, (_, i) => i + 1).filter((n) => {
    const r = Math.floor((n - 1) / 10); const c = (n - 1) % 10;
    return r >= 2 && r <= 5 && c >= 2 && c <= 7;
  });
  state.selectedNumbers = new Set(center.sort(() => Math.random() - 0.5).slice(0, state.randomCount));
  renderKenoGrid();
  renderBetSlipControls();
});
document.getElementById('btn-clear-board').addEventListener('click', () => {
  state.selectedNumbers.clear();
  renderKenoGrid();
  renderBetSlipControls();
});

document.getElementById('btn-confirm-set').addEventListener('click', () => {
  if (state.selectedNumbers.size === 0) { setBanner('Select 1 to 10 numbers first'); return; }
  const picks = Array.from(state.selectedNumbers).sort((a, b) => a - b);
  const draft = {
    id: crypto.randomUUID(),
    selectedNumbers: picks,
    betType: state.betType,
    stake: state.stake,
    maxMultiplier: maxMultiplierFor(picks.length, state.betType, state.config.happyHourMultiplier)
  };
  if (state.oneClickBet) {
    placeDrafts([draft]);
    return;
  }
  state.stagedDrafts.push(draft);
  document.getElementById('bet-slip-modal').classList.remove('hidden');
  renderBetSlipControls();
});

document.getElementById('btn-open-slip-chip').addEventListener('click', () => document.getElementById('bet-slip-modal').classList.remove('hidden'));
document.getElementById('btn-close-slip').addEventListener('click', () => document.getElementById('bet-slip-modal').classList.add('hidden'));
document.getElementById('toggle-one-click').addEventListener('change', (e) => { state.oneClickBet = e.target.checked; renderBetSlipControls(); });
document.getElementById('btn-add-another-set').addEventListener('click', () => {
  document.getElementById('btn-quick-random').click();
  document.getElementById('btn-confirm-set').click();
});
document.getElementById('btn-stake-minus').addEventListener('click', () => {
  state.stake = Math.max(MIN_STAKE_IQD, state.stake - 1000);
  state.stagedDrafts.forEach((d) => { d.stake = state.stake; });
  renderBetSlipControls();
});
document.getElementById('btn-stake-plus').addEventListener('click', () => {
  state.stake = Math.min(MAX_STAKE_IQD, state.stake + 1000);
  state.stagedDrafts.forEach((d) => { d.stake = state.stake; });
  renderBetSlipControls();
});
document.querySelectorAll('[data-add-stake]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.stake = Math.min(MAX_STAKE_IQD, state.stake + Number(btn.dataset.addStake));
    state.stagedDrafts.forEach((d) => { d.stake = state.stake; });
    renderBetSlipControls();
  });
});
document.getElementById('btn-place-all-bets').addEventListener('click', () => placeDrafts(state.stagedDrafts));

document.querySelectorAll('[data-outcome]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-outcome]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.outcomeTab = btn.dataset.outcome;
    renderOutcomeSection();
  });
});
document.querySelectorAll('[data-history]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-history]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.historyTab = btn.dataset.history;
    renderHistorySection();
  });
});

document.getElementById('btn-sign-out').addEventListener('click', () => signOut(auth));
document.getElementById('btn-open-promo').addEventListener('click', () => document.getElementById('promo-modal').classList.remove('hidden'));
document.getElementById('btn-dash-promo').addEventListener('click', () => document.getElementById('promo-modal').classList.remove('hidden'));
document.getElementById('btn-close-promo').addEventListener('click', () => document.getElementById('promo-modal').classList.add('hidden'));
document.getElementById('btn-redeem-promo').addEventListener('click', async () => {
  const code = document.getElementById('promo-code-input').value.trim().toUpperCase();
  const fb = document.getElementById('promo-feedback');
  fb.classList.remove('hidden');
  try {
    const reward = await redeemPromoInternal(state.user.uid, code);
    fb.textContent = `+${formatIqd(reward)} credited!`;
    fb.style.color = '#30d158';
  } catch (e) {
    fb.textContent = e.message || 'Redeem failed';
    fb.style.color = '#ff453a';
  }
});

// Admin save settings & create promo
const durRange = document.getElementById('admin-duration-range');
durRange.addEventListener('input', () => { document.getElementById('admin-dur-val').textContent = `${durRange.value}s`; });
document.getElementById('btn-admin-save-config').addEventListener('click', async () => {
  await setDoc(doc(db, 'app_config', 'live_settings'), {
    roundDurationSeconds: Number(durRange.value),
    happyHourMultiplier: Number(document.getElementById('admin-boost-select').value),
    autoDrawEnabled: true,
    maintenanceMode: false,
    updatedByUid: state.user.uid,
    updatedAt: serverTimestamp()
  }, { merge: true });
  setBanner('Admin Live Settings saved');
});
document.getElementById('btn-admin-create-promo').addEventListener('click', async () => {
  const code = document.getElementById('admin-promo-code').value.trim().toUpperCase();
  const reward = Math.max(1000, Math.min(5000000, Number(document.getElementById('admin-promo-reward').value) || 5000));
  if (code.length < 3) return;
  await setDoc(doc(db, 'promo_codes', code), {
    code, rewardCoins: reward, maxUses: 100, usedCount: 0, active: true,
    createdByUid: state.user.uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
  });
  setBanner(`Promo ${code} (${formatIqd(reward)}) published!`);
});
