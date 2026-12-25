// ============================================================================
// NovaKeno — Provider-Agnostic Sportsbook Data Adapter
// ============================================================================
// Clean adapter interface so any sports provider (zero-key ESPN public feed,
// API-Football, The Odds API, football-data.org via server-side Edge Function,
// or Admin Pro DEMO mode) plugs in cleanly without changing UI code.
//
// IMPORTANT: API keys are NEVER stored or read on the client.
// Demo sample matches are used strictly when Admin Pro enables Demo mode.
// ============================================================================

export const SPORTSBOOK_SPORTS = [
  { key: 'live', labelKey: 'sportLive' },
  { key: 'football', labelKey: 'sportFootball' },
  { key: 'tennis', labelKey: 'sportTennis' },
  { key: 'basketball', labelKey: 'sportBasketball' },
  { key: 'volleyball', labelKey: 'sportVolleyball' },
  { key: 'hockey', labelKey: 'sportHockey' },
  { key: 'table_tennis', labelKey: 'sportTableTennis' }
];

function pad2(n) {
  return String(n).padStart(2, '0');
}

function makeIsoOffset(minutesFromNow) {
  return new Date(Date.now() + minutesFromNow * 60000).toISOString();
}

// Structured sample matches used strictly by the Admin Pro Demo Adapter
export function getDemoAdapterMatches(sport = 'football') {
  const mk = (id, sp, slug, lgName, country, flag, hName, aName, st, clock, hScore, aScore, ml, total = null, mins = 0) => ({
    id: String(id),
    sport: sp,
    leagueSlug: slug,
    leagueName: lgName,
    leagueCountry: country,
    leagueFlag: flag,
    state: st,
    completed: st === 'post',
    statusDetail: st === 'in' ? clock : (st === 'post' ? 'FT' : `${pad2(new Date(Date.now() + mins * 60000).getHours())}:${pad2(new Date(Date.now() + mins * 60000).getMinutes())}`),
    clock: st === 'in' ? clock : '',
    date: makeIsoOffset(mins),
    venue: `${country} Arena`,
    home: { id: `${id}-h`, name: hName, shortName: hName.split(' ').slice(0, 2).join(' '), logo: '', score: hScore },
    away: { id: `${id}-a`, name: aName, shortName: aName.split(' ').slice(0, 2).join(' '), logo: '', score: aScore },
    odds: ml ? {
      moneyline: ml,
      total: total || { line: 2.5, over: 1.85, under: 1.95 },
      spread: { home: { line: -0.5, odds: 1.92 }, away: { line: 0.5, odds: 1.88 } }
    } : null,
    isDemoSample: true
  });

  const all = [
    mk('d-fb-101', 'football', 'uefa.champions', 'Champions League', 'Europe', '🇪🇺', 'Real Madrid', 'Arsenal', 'in', "64'", 2, 1, { home: 1.62, draw: 3.85, away: 5.10 }, { line: 3.5, over: 1.78, under: 2.02 }, -64),
    mk('d-fb-102', 'football', 'uefa.champions', 'Champions League', 'Europe', '🇪🇺', 'Barcelona', 'Bayern Munich', 'in', "38'", 1, 1, { home: 2.24, draw: 3.45, away: 3.05 }, { line: 3.5, over: 1.90, under: 1.90 }, -38),
    mk('d-fb-103', 'football', 'eng.1', 'Premier League', 'England', '🏴', 'Manchester City', 'Liverpool', 'pre', '', null, null, { home: 2.05, draw: 3.60, away: 3.35 }, { line: 2.5, over: 1.68, under: 2.18 }, 95),
    mk('d-fb-104', 'football', 'eng.1', 'Premier League', 'England', '🏴', 'Chelsea', 'Tottenham', 'pre', '', null, null, { home: 2.18, draw: 3.50, away: 3.15 }, { line: 2.5, over: 1.74, under: 2.08 }, 155),
    mk('d-fb-105', 'football', 'esp.1', 'La Liga', 'Spain', '🇪🇸', 'Atletico Madrid', 'Sevilla', 'pre', '', null, null, { home: 1.72, draw: 3.65, away: 4.85 }, { line: 2.5, over: 2.02, under: 1.80 }, 210),
    mk('d-fb-106', 'football', 'ita.1', 'Serie A', 'Italy', '🇮🇹', 'Inter Milan', 'AC Milan', 'in', "72'", 1, 0, { home: 1.48, draw: 4.10, away: 6.40 }, { line: 2.5, over: 2.15, under: 1.69 }, -72),
    mk('d-fb-107', 'football', 'irq.1', 'Iraq Stars League', 'Iraq', '🇮🇶', 'Al Zawraa', 'Al Quwa Al Jawiya', 'in', "54'", 1, 1, { home: 2.45, draw: 3.05, away: 2.95 }, { line: 2.5, over: 2.10, under: 1.72 }, -54),
    mk('d-fb-108', 'football', 'irq.1', 'Iraq Stars League', 'Iraq', '🇮🇶', 'Erbil SC', 'Al Shorta', 'pre', '', null, null, { home: 3.30, draw: 3.15, away: 2.18 }, { line: 2.5, over: 2.05, under: 1.76 }, 120),
    mk('d-bb-201', 'basketball', 'usa.nba', 'NBA', 'USA', '🇺🇸', 'LA Lakers', 'Boston Celtics', 'in', "Q3 06:14", 78, 81, { home: 2.28, draw: null, away: 1.66 }, { line: 224.5, over: 1.91, under: 1.91 }, -65),
    mk('d-bb-202', 'basketball', 'usa.nba', 'NBA', 'USA', '🇺🇸', 'NY Knicks', 'SA Spurs', 'pre', '', null, null, { home: 2.65, draw: null, away: 1.50 }, { line: 218.5, over: 1.88, under: 1.94 }, 140),
    mk('d-tn-301', 'tennis', 'atp.masters', 'ATP Tour', 'World', '🎾', 'C. Alcaraz', 'J. Sinner', 'in', "Set 2 • 4:3", 1, 0, { home: 1.74, draw: null, away: 2.12 }, null, -50),
    mk('d-vb-401', 'volleyball', 'cev.cl', 'CEV Champions League', 'Europe', '🏐', 'Trentino Volley', 'Jastrzebski', 'pre', '', null, null, { home: 1.82, draw: null, away: 1.98 }, null, 180),
    mk('d-hk-501', 'hockey', 'nhl', 'NHL', 'USA', '🏒', 'NY Rangers', 'Maple Leafs', 'pre', '', null, null, { home: 2.10, draw: 3.90, away: 2.85 }, { line: 5.5, over: 1.84, under: 1.96 }, 240),
    mk('d-tt-601', 'table_tennis', 'wtt', 'WTT Star Contender', 'World', '🏓', 'F. Zhendong', 'T. Moregard', 'in', "Set 4 • 8:6", 2, 1, { home: 1.42, draw: null, away: 2.80 }, null, -25)
  ];

  if (sport === 'live') return all.filter((m) => m.state === 'in');
  if (sport === 'all') return all;
  return all.filter((m) => m.sport === sport);
}

// Evaluate real System combinations math: e.g. 2/3 doubles, singles, or full combo
export function evaluateSystemBets(legs, stakePerCombo, settings = {}) {
  const valid = (Array.isArray(legs) ? legs : []).filter((l) => Number(l.odds) > 1);
  const n = valid.length;
  const maxPay = Number(settings.max_payout_iqd || 5000000);
  const stake = Math.max(0, Math.round(Number(stakePerCombo || 0)));
  if (n < 2) return { combos: n ? 1 : 0, totalStake: stake * (n ? 1 : 0), estWin: 0, label: 'Singles' };

  const combosOf = (arr, k) => {
    const out = [];
    const rec = (start, cur) => {
      if (cur.length === k) { out.push(cur.slice()); return; }
      for (let i = start; i <= arr.length - (k - cur.length); i++) {
        cur.push(arr[i]);
        rec(i + 1, cur);
        cur.pop();
      }
    };
    rec(0, []);
    return out;
  };

  const k = n >= 3 ? n - 1 : 1;
  const sets = combosOf(valid, k);
  const maxOdds = Number(settings.max_combo_odds || 250);
  const estWin = sets.reduce((sum, group) => {
    const mult = Math.min(maxOdds, group.reduce((p, g) => p * Number(g.odds || 1), 1));
    return sum + Math.min(maxPay, Math.round(stake * mult));
  }, 0);

  return {
    k,
    n,
    combos: sets.length,
    totalStake: stake * sets.length,
    estWin,
    label: `${k}/${n} System (${sets.length} bets)`
  };
}

export function generateBookingCode(len = 5) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  const arr = typeof crypto !== 'undefined' && crypto.getRandomValues ? crypto.getRandomValues(new Uint8Array(len)) : null;
  for (let i = 0; i < len; i++) {
    const idx = arr ? arr[i] % chars.length : Math.floor(Math.random() * chars.length);
    out += chars[idx];
  }
  return out;
}

export function createSportsbookAdapter({
  getMode,
  liveFetchBoard,
  liveFetchDetail
}) {
  return {
    async fetchScoreboard(params = {}) {
      const mode = typeof getMode === 'function' ? getMode() : 'live';
      if (mode === 'demo') {
        const sport = params.sport || 'football';
        return {
          matches: getDemoAdapterMatches(sport),
          failedLeagues: [],
          fetchedAt: new Date().toISOString(),
          viaBackendProxy: false,
          adapter: 'demo'
        };
      }
      const res = await liveFetchBoard(params);
      return { ...res, adapter: 'live' };
    },
    async fetchMatchDetail(leagueSlug, matchId, forceFresh = false) {
      const mode = typeof getMode === 'function' ? getMode() : 'live';
      if (mode === 'demo' && String(matchId).startsWith('d-')) {
        const m = getDemoAdapterMatches('all').find((x) => x.id === String(matchId));
        if (!m) throw new Error('Match not found');
        return {
          id: m.id,
          state: m.state,
          completed: m.completed,
          clock: m.clock,
          statusDetail: m.statusDetail,
          home: m.home,
          away: m.away,
          stats: [
            { labelKey: 'possession', home: '54', away: '46', homeNum: 54, awayNum: 46, suffix: '%' },
            { labelKey: 'shots', home: '11', away: '8', homeNum: 11, awayNum: 8, suffix: '' },
            { labelKey: 'shotsOnTarget', home: '5', away: '3', homeNum: 5, awayNum: 3, suffix: '' },
            { labelKey: 'corners', home: '6', away: '4', homeNum: 6, awayNum: 4, suffix: '' },
            { labelKey: 'yellowCards', home: '2', away: '1', homeNum: 2, awayNum: 1, suffix: '' }
          ],
          halfCorners: { available: true, exactMatch: true, home: { h1: 3, h2: 3, total: 6 }, away: { h1: 2, h2: 2, total: 4 } },
          pitchEvents: m.state === 'in' ? [{ clock: m.clock, type: 'attack', side: 'home', label: 'Dangerous Attack', text: `${m.home.name} pressing forward`, x: 76, y: 42 }] : [],
          keyEvents: [],
          lineups: { home: { formation: '4-3-3', starters: [], bench: [] }, away: { formation: '4-2-3-1', starters: [], bench: [] } },
          odds: m.odds
        };
      }
      return liveFetchDetail(leagueSlug, matchId, forceFresh);
    }
  };
}
