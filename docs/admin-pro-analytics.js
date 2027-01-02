// ============================================================================
// Admin Pro Real-Time Analytics & Presence Module
// - Tracks unique session visits (track_site_visit) & online presence (heartbeat_presence)
// - Live Monitor screen: Online Users, Open Sportsbook Bets + Username, Visits Today/Week/Month
// - User Registry screen: Registered At, Last Sign-In, Auth Method (Email / Google / Admin)
// - Profit & Loss Per-User Breakdown: Casino • Sportsbook • Live Keno • Total
// 100% real Supabase RPCs protected by public.is_pro_admin(auth.uid()). Zero mock data.
// ============================================================================

import { supabase } from './supabase-data.js?v=32';

const COPY = {
  en: {
    liveTileTitle: 'Live Monitor',
    liveTileSub: 'Online • Open Bets • Visits',
    liveTitle: 'Live Monitor',
    liveSub: 'Real-time online users, open sportsbook bets & site visits from Supabase.',
    regTileTitle: 'User Registry',
    regTileSub: 'Sign-up date • Google / Email / Admin',
    regTitle: 'User Registration Registry',
    regSub: 'Exact sign-up date, last sign-in & registration method for every account.',
    onlineNow: 'Online Now',
    openBetsLbl: 'Open Sports Bets',
    openStakeLbl: 'Open Stake',
    visitsToday: 'Visits Today',
    visitsWeek: 'Visits (7 Days)',
    visitsMonth: 'Visits (30 Days)',
    uniqueSub: (n) => `${n} unique`,
    onlineListTitle: 'Online Users (last 3 min)',
    openBetsListTitle: 'Open Sportsbook Bets',
    noOnline: 'No users active in the last 3 minutes.',
    noOpenBets: 'No open sportsbook bets right now.',
    allMethods: 'All',
    methodGoogle: 'Google',
    methodEmail: 'Email',
    methodAdmin: 'Admin Created',
    totalUsersLbl: 'Total Users',
    searchRegPh: 'Search username or email...',
    noRegRows: 'No matching user registrations found.',
    registeredLbl: 'Registered',
    lastLoginLbl: 'Last Sign-In',
    neverLbl: 'Never',
    pageLbl: 'Page',
    stakeLbl: 'Stake',
    potentialLbl: 'Potential',
    oddsLbl: 'Odds',
    profitUsersTitle: 'Per-User Profit & Loss (Casino • Sportsbook • Live Keno)',
    profitUsersSub: 'House Net Profit = Wagered − Payout. Positive (+) = Site Profit, Negative (−) = User Won.',
    searchProfitPh: 'Search user...',
    sortHouseHigh: 'Highest Site Profit',
    sortUserWin: 'Biggest User Winner',
    sortWagered: 'Highest Wagered',
    casinoLbl: 'Casino',
    sportsbookLbl: 'Sportsbook',
    kenoLbl: 'Live Keno',
    totalLbl: 'Total Net',
    roundsLbl: 'rounds',
    noProfitUsers: 'No settled bets in this period yet.',
    migrationNotice: 'Run SQL migration 20261231000027_admin_live_users_profit.sql in Supabase SQL Editor to enable this screen.',
    loading: 'Loading...',
    refreshErr: 'Could not load data from Supabase.',
    modeReal: 'REAL',
    modeVirtual: 'VIRTUAL'
  },
  kmr: {
    liveTileTitle: 'مۆنیتۆرا لایڤ',
    liveTileSub: 'ئۆنلاین • گرێیێن ڤەکری • سەردان',
    liveTitle: 'مۆنیتۆرا لایڤ',
    liveSub: 'بکارهێنەرێن ئۆنلاین، گرێیێن سپۆرتێن ڤەکری و سەردانێن سایتی ب شێوێ ڕاستەقینە ژ Supabase.',
    regTileTitle: 'تۆمارا بکارهێنەران',
    regTileSub: 'دەمێ تۆمارکرنێ • Google / Email / ئەدمین',
    regTitle: 'تۆمارا بکارهێنەر و جۆرێ چوونەژوورێ',
    regSub: 'ڕۆژا دروستکرنێ، دوماهی چوونەژوور و شێوێ تۆمارکرنا هەر هەژمارەکێ.',
    onlineNow: 'نوکە ئۆنلاین',
    openBetsLbl: 'گرێیێن سپۆرتێن ڤەکری',
    openStakeLbl: 'کۆمێ گرێیێن ڤەکری',
    visitsToday: 'سەردانێن ئەڤرۆ',
    visitsWeek: 'سەردانێن حەفتیێ (7 ڕۆژ)',
    visitsMonth: 'سەردانێن هەیڤێ (30 ڕۆژ)',
    uniqueSub: (n) => `${n} جودا`,
    onlineListTitle: 'بکارهێنەرێن ئۆنلاین (د 3 خولەکێن دوماهیێ دا)',
    openBetsListTitle: 'گرێیێن سپۆرتێن ڤەکری',
    noOnline: 'چ بکارهێنەر د 3 خولەکێن دوماهیێ دا ئۆنلاین نینن.',
    noOpenBets: 'نوکە چ گرێیێن سپۆرتێن ڤەکری نینن.',
    allMethods: 'هەمی',
    methodGoogle: 'Google',
    methodEmail: 'Email',
    methodAdmin: 'ئەدمین دروستکری',
    totalUsersLbl: 'هەمی بکارهێنەر',
    searchRegPh: 'لێگەڕیانا ناڤ یان ئیمەیلی...',
    noRegRows: 'چ تۆمار نەهاتنە دیتن.',
    registeredLbl: 'ڕۆژا تۆمارێ',
    lastLoginLbl: 'دوماهی چوونەژوور',
    neverLbl: 'چ جار',
    pageLbl: 'پەیج',
    stakeLbl: 'گرێ',
    potentialLbl: 'بردنا چاڤەڕێکری',
    oddsLbl: 'ئۆدز',
    profitUsersTitle: 'قازانج و زیانا هەر یوسەرەکی (کاسینو • سپۆرتسبووک • کینۆ)',
    profitUsersSub: 'قازانجا سایتی = گرێ − بردن. (+) = قازانجا سایتی، (−) = بردنا یوسەری.',
    searchProfitPh: 'لێگەڕیانا یوسەری...',
    sortHouseHigh: 'زۆرترین قازانجا سایتی',
    sortUserWin: 'زۆرترین بردنا یوسەری',
    sortWagered: 'زۆرترین گرێ',
    casinoLbl: 'کاسینو',
    sportsbookLbl: 'سپۆرتسبووک',
    kenoLbl: 'کینۆیا لایڤ',
    totalLbl: 'کۆمێ گشتی',
    roundsLbl: 'جار',
    noProfitUsers: 'چ گرێیێن حیسابکری دڤی دەمی دا نینن.',
    migrationNotice: 'SQL migration 20261231000027_admin_live_users_profit.sql ل Supabase SQL Editor دا بکاربینە دا ئەڤ پەیجە کار بکەت.',
    loading: 'چاڤەرێ بە...',
    refreshErr: 'داتا ژ Supabase نەهاتنە خوێندن.',
    modeReal: 'REAL',
    modeVirtual: 'VIRTUAL'
  },
  ckb: {
    liveTileTitle: 'چاودێری ڕاستەوخۆ',
    liveTileSub: 'ئۆنلاین • گرێ کراوەکان • سەردان',
    liveTitle: 'چاودێری ڕاستەوخۆ',
    liveSub: 'بەکارهێنەرانی ئۆنلاین، گرێی وەرزشی کراوە و سەردانەکانی سایت بە شێوەی ڕاستەقینە لە Supabase.',
    regTileTitle: 'تۆماری بەکارهێنەران',
    regTileSub: 'بەرواری تۆمار • Google / Email / ئەدمین',
    regTitle: 'تۆماری بەکارهێنەران و شێوازی چوونەژوور',
    regSub: 'بەرواری دروستکردن، دوا چوونەژوور و شێوازی تۆمارکردنی هەر هەژمارێک.',
    onlineNow: 'ئێستا ئۆنلاین',
    openBetsLbl: 'گرێی وەرزشی کراوە',
    openStakeLbl: 'کۆی گرێ کراوەکان',
    visitsToday: 'سەردانەکانی ئەمڕۆ',
    visitsWeek: 'سەردانی هەفتە (7 ڕۆژ)',
    visitsMonth: 'سەردانی مانگ (30 ڕۆژ)',
    uniqueSub: (n) => `${n} جیاواز`,
    onlineListTitle: 'بەکارهێنەرانی ئۆنلاین (دوایین 3 خولەک)',
    openBetsListTitle: 'گرێی وەرزشی کراوەکان',
    noOnline: 'هیچ بەکارهێنەرێک لە 3 خولەکی ڕابردوودا ئۆنلاین نییە.',
    noOpenBets: 'ئێستا هیچ گرێیەکی وەرزشی کراوە نییە.',
    allMethods: 'هەموو',
    methodGoogle: 'Google',
    methodEmail: 'Email',
    methodAdmin: 'دروستکراوی ئەدمین',
    totalUsersLbl: 'کۆی بەکارهێنەران',
    searchRegPh: 'گەڕان بۆ ناو یان ئیمەیل...',
    noRegRows: 'هیچ تۆمارێک نەدۆزرایەوە.',
    registeredLbl: 'بەرواری تۆمار',
    lastLoginLbl: 'دوا چوونەژوور',
    neverLbl: 'هەرگیز',
    pageLbl: 'پەڕە',
    stakeLbl: 'بڕ',
    potentialLbl: 'بردنەوەی چاوەڕوانکراو',
    oddsLbl: 'ئۆدز',
    profitUsersTitle: 'قازانج و زیانی هەر یوسەرێک (کاسینۆ • سپۆرتسبووک • کینۆ)',
    profitUsersSub: 'قازانجی سایت = بڕی گرێ − بردنەوە. (+) = قازانجی سایت، (−) = بردنەوەی یوسەر.',
    searchProfitPh: 'گەڕان بۆ یوسەر...',
    sortHouseHigh: 'زۆرترین قازانجی سایت',
    sortUserWin: 'زۆرترین بردنەوەی یوسەر',
    sortWagered: 'زۆرترین گرێ',
    casinoLbl: 'کاسینۆ',
    sportsbookLbl: 'سپۆرتسبووک',
    kenoLbl: 'کینۆی لایڤ',
    totalLbl: 'کۆی گشتی',
    roundsLbl: 'جار',
    noProfitUsers: 'هیچ گرێیەکی حیسابکراو لەم ماوەیەدا نییە.',
    migrationNotice: 'SQL migration 20261231000027_admin_live_users_profit.sql لە Supabase SQL Editor جێبەجێ بکە بۆ چالاککردنی ئەم بەشە.',
    loading: 'چاوەڕێ بە...',
    refreshErr: 'نەتوانرا داتا لە Supabase بهێندرێت.',
    modeReal: 'REAL',
    modeVirtual: 'VIRTUAL'
  },
  ar: {
    liveTileTitle: 'المراقبة المباشرة',
    liveTileSub: 'متصل • رهانات مفتوحة • زيارات',
    liveTitle: 'المراقبة المباشرة',
    liveSub: 'المستخدمون المتصلون والرهانات الرياضية المفتوحة والزيارات الحقيقية من Supabase.',
    regTileTitle: 'سجل المستخدمين',
    regTileSub: 'تاريخ التسجيل • Google / Email / الأدمن',
    regTitle: 'سجل تسجيل المستخدمين وطريقة الدخول',
    regSub: 'تاريخ الإنشاء، آخر تسجيل دخول، وطريقة التسجيل لكل حساب.',
    onlineNow: 'متصل الآن',
    openBetsLbl: 'الرهانات المفتوحة',
    openStakeLbl: 'مجموع الرهانات',
    visitsToday: 'زيارات اليوم',
    visitsWeek: 'زيارات الأسبوع (7 أيام)',
    visitsMonth: 'زيارات الشهر (30 يوماً)',
    uniqueSub: (n) => `${n} فريد`,
    onlineListTitle: 'المستخدمون المتصلون (آخر 3 دقائق)',
    openBetsListTitle: 'الرهانات الرياضية المفتوحة',
    noOnline: 'لا يوجد مستخدمون متصلون خلال آخر 3 دقائق.',
    noOpenBets: 'لا توجد رهانات رياضية مفتوحة حالياً.',
    allMethods: 'الكل',
    methodGoogle: 'Google',
    methodEmail: 'Email',
    methodAdmin: 'إنشاء أدمن',
    totalUsersLbl: 'إجمالي المستخدمين',
    searchRegPh: 'ابحث عن الاسم أو البريد...',
    noRegRows: 'لم يتم العثور على حسابات مطابقة.',
    registeredLbl: 'تاريخ التسجيل',
    lastLoginLbl: 'آخر دخول',
    neverLbl: 'أبداً',
    pageLbl: 'الصفحة',
    stakeLbl: 'الرهان',
    potentialLbl: 'العائد المتوقع',
    oddsLbl: 'الأودز',
    profitUsersTitle: 'أرباح وخسائر كل مستخدم (كازينو • سبورتسبوك • كينو)',
    profitUsersSub: 'ربح الموقع = المراهَن − المدفوع. (+) = ربح الموقع، (−) = ربح المستخدم.',
    searchProfitPh: 'ابحث عن مستخدم...',
    sortHouseHigh: 'أعلى ربح للموقع',
    sortUserWin: 'أكبر فائز من المستخدمين',
    sortWagered: 'الأكثر مراهنة',
    casinoLbl: 'كازينو',
    sportsbookLbl: 'سبورتسبوك',
    kenoLbl: 'كينو مباشر',
    totalLbl: 'الصافي الإجمالي',
    roundsLbl: 'جولة',
    noProfitUsers: 'لا توجد رهانات محسومة في هذه الفترة.',
    migrationNotice: 'نفّذ ملف SQL migration 20261231000027_admin_live_users_profit.sql في Supabase لتفعيل هذه الشاشة.',
    loading: 'جارٍ التحميل...',
    refreshErr: 'تعذّر جلب البيانات من Supabase.',
    modeReal: 'REAL',
    modeVirtual: 'VIRTUAL'
  }
};

function esc(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtIqd(n) {
  const v = Math.round(Number(n || 0));
  return `${v.toLocaleString('en-US')} IQD`;
}

function fmtSigned(n) {
  const v = Math.round(Number(n || 0));
  return `${v > 0 ? '+' : ''}${v.toLocaleString('en-US')} IQD`;
}

function fmtDate(iso, neverTxt) {
  if (!iso) return neverTxt || '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return neverTxt || '—';
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function isMissingRpcError(err) {
  const msg = String(err?.message || err || '').toLowerCase();
  return err?.code === 'PGRST202' || err?.code === '42883' || msg.includes('could not find the function') || msg.includes('does not exist');
}

let _ctx = {
  getLang: () => 'en',
  getCurrentPage: () => 'home',
  isAuthenticated: () => false,
  isProAdmin: () => false,
  getProfitPeriod: () => 'month'
};

let _state = {
  liveData: null,
  liveMissingSql: false,
  liveLoading: false,
  regData: null,
  regMissingSql: false,
  regLoading: false,
  regMethod: 'all',
  regSearch: '',
  profitUsersData: null,
  profitUsersMissingSql: false,
  profitUsersSearch: '',
  profitUsersSort: 'house_profit_desc'
};

let _heartbeatTimer = null;
let _visitTracked = false;
let _bound = false;

function c() {
  const lang = _ctx.getLang();
  return COPY[lang] || COPY.en;
}

function getOrCreateSessionKey() {
  try {
    const existing = sessionStorage.getItem('novvabet_visit_sid_v1');
    if (existing && existing.length >= 12) return existing;
    const key = `vs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    sessionStorage.setItem('novvabet_visit_sid_v1', key);
    return key;
  } catch (_) {
    return `vs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  }
}

export async function trackSiteVisitOnce() {
  if (_visitTracked || !supabase) return;
  _visitTracked = true;
  try {
    const key = getOrCreateSessionKey();
    await supabase.rpc('track_site_visit', {
      p_session_key: key,
      p_page: String(_ctx.getCurrentPage() || 'home').slice(0, 48)
    });
  } catch (_) {}
}

export async function sendPresenceHeartbeat(pageOverride) {
  if (!supabase || !_ctx.isAuthenticated()) return;
  try {
    const page = String(pageOverride || _ctx.getCurrentPage() || 'home').slice(0, 48);
    await supabase.rpc('heartbeat_presence', { p_page: page });
  } catch (_) {}
}

function startPresenceLoop() {
  if (_heartbeatTimer) return;
  sendPresenceHeartbeat();
  _heartbeatTimer = setInterval(() => {
    if (document.visibilityState === 'visible') sendPresenceHeartbeat();
  }, 45000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') sendPresenceHeartbeat();
  });
}

function setTxt(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

export function applyAdminProAnalyticsLanguage() {
  const t = c();
  setTxt('tile-title-live-ops', t.liveTileTitle);
  setTxt('sub-admin-live-ops', t.liveTileSub);
  setTxt('tile-title-registry', t.regTileTitle);
  setTxt('sub-admin-registry', t.regTileSub);

  setTxt('admin-live-ops-title', t.liveTitle);
  setTxt('admin-live-ops-sub', t.liveSub);
  setTxt('admin-reg-title', t.regTitle);
  setTxt('admin-reg-sub', t.regSub);

  setTxt('btn-reg-method-all', t.allMethods);
  setTxt('btn-reg-method-google', t.methodGoogle);
  setTxt('btn-reg-method-email', t.methodEmail);
  setTxt('btn-reg-method-admin', t.methodAdmin);
  const regSearchEl = document.getElementById('admin-reg-search');
  if (regSearchEl) regSearchEl.placeholder = t.searchRegPh;

  setTxt('admin-profit-users-title', t.profitUsersTitle);
  setTxt('admin-profit-users-sub', t.profitUsersSub);
  const pfSearchEl = document.getElementById('admin-profit-users-search');
  if (pfSearchEl) pfSearchEl.placeholder = t.searchProfitPh;
  const sortEl = document.getElementById('admin-profit-users-sort');
  if (sortEl) {
    const opts = sortEl.options;
    if (opts[0]) opts[0].textContent = t.sortHouseHigh;
    if (opts[1]) opts[1].textContent = t.sortUserWin;
    if (opts[2]) opts[2].textContent = t.sortWagered;
  }

  if (_ctx.isProAdmin()) {
    renderLiveMonitor();
    renderUserRegistry();
    renderPerUserProfits();
  }
}

function renderLiveMonitor() {
  const t = c();
  const banner = document.getElementById('admin-live-migration-banner');
  const kpiEl = document.getElementById('admin-live-kpi-grid');
  const onlineEl = document.getElementById('admin-live-online-list');
  const betsEl = document.getElementById('admin-live-open-bets-list');
  const hubBadge = document.getElementById('badge-admin-live-ops');
  if (!kpiEl && !onlineEl && !betsEl) return;

  if (banner) {
    banner.classList.toggle('hidden', !_state.liveMissingSql);
    if (_state.liveMissingSql) banner.textContent = t.migrationNotice;
  }

  const d = _state.liveData;
  if (hubBadge && d) {
    hubBadge.textContent = String(Number(d.online_count || 0));
    hubBadge.classList.remove('hidden');
  }

  if (kpiEl) {
    if (!d) {
      kpiEl.innerHTML = `<p class="panel-copy" style="margin:0;">${esc(_state.liveLoading ? t.loading : t.refreshErr)}</p>`;
    } else {
      kpiEl.innerHTML = `
        <div class="pro-profit-card">
          <div class="pro-profit-card-top"><small>${esc(t.onlineNow)}</small><span class="apa-dot-live" aria-hidden="true"></span></div>
          <strong class="pro-profit-val mono pos" dir="ltr">${Number(d.online_count || 0).toLocaleString('en-US')}</strong>
        </div>
        <div class="pro-profit-card">
          <div class="pro-profit-card-top"><small>${esc(t.openBetsLbl)}</small></div>
          <strong class="pro-profit-val mono" dir="ltr">${Number(d.open_bets_count || 0).toLocaleString('en-US')}</strong>
          <div class="pro-profit-meta">${esc(t.openStakeLbl)}: <span class="mono" dir="ltr">${esc(fmtIqd(d.open_bets_stake || 0))}</span></div>
        </div>
        <div class="pro-profit-card">
          <div class="pro-profit-card-top"><small>${esc(t.visitsToday)}</small></div>
          <strong class="pro-profit-val mono" dir="ltr">${Number(d.visits_today || 0).toLocaleString('en-US')}</strong>
          <div class="pro-profit-meta">${esc(t.uniqueSub(Number(d.unique_today || 0)))}</div>
        </div>
        <div class="pro-profit-card">
          <div class="pro-profit-card-top"><small>${esc(t.visitsWeek)}</small></div>
          <strong class="pro-profit-val mono" dir="ltr">${Number(d.visits_week || 0).toLocaleString('en-US')}</strong>
          <div class="pro-profit-meta">${esc(t.uniqueSub(Number(d.unique_week || 0)))}</div>
        </div>
        <div class="pro-profit-card">
          <div class="pro-profit-card-top"><small>${esc(t.visitsMonth)}</small></div>
          <strong class="pro-profit-val mono" dir="ltr">${Number(d.visits_month || 0).toLocaleString('en-US')}</strong>
          <div class="pro-profit-meta">${esc(t.uniqueSub(Number(d.unique_month || 0)))}</div>
        </div>
      `;
    }
  }

  setTxt('admin-live-online-title', t.onlineListTitle);
  setTxt('admin-live-open-bets-title', t.openBetsListTitle);

  if (onlineEl) {
    const users = Array.isArray(d?.online_users) ? d.online_users : [];
    if (!users.length) {
      onlineEl.innerHTML = `<p class="panel-copy" style="margin:0;">${esc(t.noOnline)}</p>`;
    } else {
      onlineEl.innerHTML = users.map((u) => `
        <div class="ledger-card apa-row-card">
          <div class="card-header-row">
            <div>
              <span class="apa-dot-live" aria-hidden="true"></span>
              <strong>${esc(u.username || u.display_name || 'Player')}</strong>
              ${u.email ? `<span class="muted-small"> · ${esc(u.email)}</span>` : ''}
            </div>
            <span class="apa-pill">${esc(t.pageLbl)}: ${esc(u.current_page || 'home')}</span>
          </div>
          <div class="muted-small" style="margin-top:4px;">${esc(fmtDate(u.last_seen_at, '—'))}</div>
        </div>
      `).join('');
    }
  }

  if (betsEl) {
    const bets = Array.isArray(d?.open_bets) ? d.open_bets : [];
    if (!bets.length) {
      betsEl.innerHTML = `<p class="panel-copy" style="margin:0;">${esc(t.noOpenBets)}</p>`;
    } else {
      betsEl.innerHTML = bets.map((b) => `
        <div class="ledger-card apa-row-card">
          <div class="card-header-row">
            <div>
              <strong>@${esc(b.username || 'Player')}</strong>
              <span class="muted-small mono"> · ${esc(b.bet_code || '')}</span>
            </div>
            <span class="apa-pill ${b.wallet_mode === 'REAL' ? 'real' : 'virtual'}">${esc(b.wallet_mode === 'REAL' ? t.modeReal : t.modeVirtual)}</span>
          </div>
          ${b.selections_summary ? `<div class="apa-sel-summary">${esc(b.selections_summary)}</div>` : ''}
          <div class="pro-profit-meta" style="margin-top:6px;">
            ${esc(t.stakeLbl)}: <strong class="mono" dir="ltr">${esc(fmtIqd(b.stake))}</strong> ·
            ${esc(t.oddsLbl)}: <strong class="mono" dir="ltr">${Number(b.combined_odds || 1).toFixed(2)}</strong> ·
            ${esc(t.potentialLbl)}: <strong class="mono gold-label" dir="ltr">${esc(fmtIqd(b.potential_payout))}</strong>
          </div>
          <div class="muted-small" style="margin-top:4px;">${esc(fmtDate(b.created_at, '—'))}</div>
        </div>
      `).join('');
    }
  }
}

function renderUserRegistry() {
  const t = c();
  const banner = document.getElementById('admin-reg-migration-banner');
  const kpiEl = document.getElementById('admin-reg-kpi-grid');
  const listEl = document.getElementById('admin-reg-list');
  const hubBadge = document.getElementById('badge-admin-registry');
  if (!kpiEl && !listEl) return;

  if (banner) {
    banner.classList.toggle('hidden', !_state.regMissingSql);
    if (_state.regMissingSql) banner.textContent = t.migrationNotice;
  }

  const d = _state.regData;
  if (hubBadge && d) {
    hubBadge.textContent = String(Number(d.total_users || 0));
    hubBadge.classList.remove('hidden');
  }

  if (kpiEl && d) {
    kpiEl.innerHTML = `
      <div class="pro-profit-card"><small>${esc(t.totalUsersLbl)}</small><strong class="pro-profit-val mono">${Number(d.total_users || 0)}</strong></div>
      <div class="pro-profit-card"><small>${esc(t.methodGoogle)}</small><strong class="pro-profit-val mono" style="color:#60a5fa;">${Number(d.google_count || 0)}</strong></div>
      <div class="pro-profit-card"><small>${esc(t.methodEmail)}</small><strong class="pro-profit-val mono" style="color:#fbbf24;">${Number(d.email_count || 0)}</strong></div>
      <div class="pro-profit-card"><small>${esc(t.methodAdmin)}</small><strong class="pro-profit-val mono" style="color:#34d399;">${Number(d.admin_count || 0)}</strong></div>
    `;
  }

  if (listEl) {
    const q = _state.regSearch.trim().toLowerCase();
    const rows = (Array.isArray(d?.users) ? d.users : []).filter((u) => {
      if (_state.regMethod !== 'all' && u.auth_method !== _state.regMethod) return false;
      if (!q) return true;
      return (
        String(u.username || '').toLowerCase().includes(q) ||
        String(u.display_name || '').toLowerCase().includes(q) ||
        String(u.email || '').toLowerCase().includes(q)
      );
    });
    if (!rows.length) {
      listEl.innerHTML = `<p class="panel-copy" style="margin:0;">${esc(_state.regLoading ? t.loading : t.noRegRows)}</p>`;
      return;
    }
    listEl.innerHTML = rows.map((u) => {
      const mCls = u.auth_method === 'google' ? 'google' : (u.auth_method === 'admin' ? 'admin' : 'email');
      const mLbl = u.auth_method === 'google' ? t.methodGoogle : (u.auth_method === 'admin' ? t.methodAdmin : t.methodEmail);
      return `
        <div class="ledger-card apa-row-card">
          <div class="card-header-row">
            <div>
              <strong>${esc(u.display_name || u.username || 'Player')}</strong>
              ${u.username ? `<span class="muted-small"> (@${esc(u.username)})</span>` : ''}
            </div>
            <span class="apa-method-badge ${mCls}">${esc(mLbl)}</span>
          </div>
          <div class="muted-small" style="margin-top:3px;">${esc(u.email || '')} · <strong class="mono">${esc(fmtIqd(u.balance || 0))}</strong></div>
          <div class="apa-date-grid">
            <div><small>${esc(t.registeredLbl)}</small><strong class="mono" dir="ltr">${esc(fmtDate(u.registered_at, t.neverLbl))}</strong></div>
            <div><small>${esc(t.lastLoginLbl)}</small><strong class="mono" dir="ltr">${esc(fmtDate(u.last_sign_in_at, t.neverLbl))}</strong></div>
          </div>
        </div>
      `;
    }).join('');
  }
}

function toneCls(val) {
  const n = Number(val || 0);
  if (n > 0) return 'pos';
  if (n < 0) return 'neg';
  return 'flat';
}

function renderPerUserProfits() {
  const t = c();
  const banner = document.getElementById('admin-profit-users-banner');
  const summaryEl = document.getElementById('admin-profit-users-summary');
  const listEl = document.getElementById('admin-profit-users-list');
  if (!listEl) return;

  if (banner) {
    banner.classList.toggle('hidden', !_state.profitUsersMissingSql);
    if (_state.profitUsersMissingSql) banner.textContent = t.migrationNotice;
  }

  const d = _state.profitUsersData;
  if (summaryEl && d?.totals) {
    const tot = d.totals;
    summaryEl.innerHTML = `
      <div class="pro-profit-mini-chip"><small>${esc(t.casinoLbl)}</small><strong class="mono ${toneCls(tot.casino_house_profit)}" dir="ltr">${esc(fmtSigned(tot.casino_house_profit))}</strong></div>
      <div class="pro-profit-mini-chip"><small>${esc(t.sportsbookLbl)}</small><strong class="mono ${toneCls(tot.sb_house_profit)}" dir="ltr">${esc(fmtSigned(tot.sb_house_profit))}</strong></div>
      <div class="pro-profit-mini-chip"><small>${esc(t.kenoLbl)}</small><strong class="mono ${toneCls(tot.keno_house_profit)}" dir="ltr">${esc(fmtSigned(tot.keno_house_profit))}</strong></div>
      <div class="pro-profit-mini-chip"><small>${esc(t.totalLbl)}</small><strong class="mono ${toneCls(tot.total_house_profit)}" dir="ltr">${esc(fmtSigned(tot.total_house_profit))}</strong></div>
    `;
  }

  const q = _state.profitUsersSearch.trim().toLowerCase();
  const rows = (Array.isArray(d?.users) ? [...d.users] : []).filter((u) => {
    if (!q) return true;
    return (
      String(u.username || '').toLowerCase().includes(q) ||
      String(u.display_name || '').toLowerCase().includes(q) ||
      String(u.email || '').toLowerCase().includes(q)
    );
  });

  if (_state.profitUsersSort === 'user_win_desc') {
    rows.sort((a, b) => Number(a.total_house_profit || 0) - Number(b.total_house_profit || 0));
  } else if (_state.profitUsersSort === 'wagered_desc') {
    rows.sort((a, b) => Number(b.total_wagered || 0) - Number(a.total_wagered || 0));
  } else {
    rows.sort((a, b) => Number(b.total_house_profit || 0) - Number(a.total_house_profit || 0));
  }

  if (!rows.length) {
    listEl.innerHTML = `<p class="panel-copy" style="margin:0;">${esc(t.noProfitUsers)}</p>`;
    return;
  }

  listEl.innerHTML = rows.map((u) => `
    <div class="ledger-card apa-row-card">
      <div class="card-header-row">
        <div>
          <strong>${esc(u.display_name || u.username || 'Player')}</strong>
          ${u.username ? `<span class="muted-small"> (@${esc(u.username)})</span>` : ''}
        </div>
        <strong class="pro-profit-val mono ${toneCls(u.total_house_profit)}" style="font-size:14.5px;" dir="ltr">${esc(fmtSigned(u.total_house_profit))}</strong>
      </div>
      <div class="muted-small" style="margin-top:2px;">${esc(u.email || '')} · ${esc(t.totalLbl)} · <span class="mono" dir="ltr">${esc(fmtIqd(u.total_wagered || 0))}</span></div>
      <div class="apa-game-breakdown">
        <div class="apa-game-cell">
          <small>${esc(t.casinoLbl)} (${Number(u.casino_rounds || 0)})</small>
          <strong class="mono ${toneCls(u.casino_house_profit)}" dir="ltr">${esc(fmtSigned(u.casino_house_profit))}</strong>
        </div>
        <div class="apa-game-cell">
          <small>${esc(t.sportsbookLbl)} (${Number(u.sb_rounds || 0)})</small>
          <strong class="mono ${toneCls(u.sb_house_profit)}" dir="ltr">${esc(fmtSigned(u.sb_house_profit))}</strong>
        </div>
        <div class="apa-game-cell">
          <small>${esc(t.kenoLbl)} (${Number(u.keno_rounds || 0)})</small>
          <strong class="mono ${toneCls(u.keno_house_profit)}" dir="ltr">${esc(fmtSigned(u.keno_house_profit))}</strong>
        </div>
      </div>
    </div>
  `).join('');
}

export async function refreshLiveMonitor() {
  if (!supabase || !_ctx.isProAdmin()) return;
  _state.liveLoading = true;
  renderLiveMonitor();
  try {
    const { data, error } = await supabase.rpc('admin_pro_get_live_overview');
    if (error) throw error;
    _state.liveMissingSql = false;
    _state.liveData = data || null;
  } catch (err) {
    if (isMissingRpcError(err)) _state.liveMissingSql = true;
  } finally {
    _state.liveLoading = false;
    renderLiveMonitor();
  }
}

export async function refreshUserRegistry() {
  if (!supabase || !_ctx.isProAdmin()) return;
  _state.regLoading = true;
  renderUserRegistry();
  try {
    const { data, error } = await supabase.rpc('admin_pro_get_user_registrations', {
      p_search: _state.regSearch.trim(),
      p_method: _state.regMethod,
      p_limit: 200
    });
    if (error) throw error;
    _state.regMissingSql = false;
    _state.regData = data || null;
  } catch (err) {
    if (isMissingRpcError(err)) _state.regMissingSql = true;
  } finally {
    _state.regLoading = false;
    renderUserRegistry();
  }
}

export async function refreshPerUserProfits(periodOverride) {
  if (!supabase || !_ctx.isProAdmin()) return;
  const period = periodOverride || _ctx.getProfitPeriod() || 'month';
  try {
    const { data, error } = await supabase.rpc('admin_pro_get_user_profits', {
      p_period: period,
      p_search: '',
      p_limit: 200
    });
    if (error) throw error;
    _state.profitUsersMissingSql = false;
    _state.profitUsersData = data || null;
  } catch (err) {
    if (isMissingRpcError(err)) _state.profitUsersMissingSql = true;
  } finally {
    renderPerUserProfits();
  }
}

function bindEventsOnce() {
  if (_bound) return;
  _bound = true;

  document.getElementById('btn-admin-refresh-live-ops')?.addEventListener('click', () => refreshLiveMonitor());
  document.getElementById('btn-admin-refresh-reg')?.addEventListener('click', () => refreshUserRegistry());

  document.getElementById('admin-reg-search')?.addEventListener('input', (e) => {
    _state.regSearch = e.target.value || '';
    renderUserRegistry();
  });

  document.querySelectorAll('[data-reg-method]').forEach((btn) => {
    btn.addEventListener('click', () => {
      _state.regMethod = btn.dataset.regMethod || 'all';
      document.querySelectorAll('[data-reg-method]').forEach((b) => b.classList.toggle('active', b === btn));
      renderUserRegistry();
    });
  });

  document.getElementById('admin-profit-users-search')?.addEventListener('input', (e) => {
    _state.profitUsersSearch = e.target.value || '';
    renderPerUserProfits();
  });

  document.getElementById('admin-profit-users-sort')?.addEventListener('change', (e) => {
    _state.profitUsersSort = e.target.value || 'house_profit_desc';
    renderPerUserProfits();
  });
}

export function initAdminProAnalytics(ctx) {
  _ctx = { ..._ctx, ...(ctx || {}) };
  bindEventsOnce();
  applyAdminProAnalyticsLanguage();
  trackSiteVisitOnce();
  startPresenceLoop();
}
