// ============================================================================
// NovaBet — Provider-Agnostic Sportsbook Data Adapter (V5)
// ============================================================================
// Clean adapter interface so any authorized sports provider (API-Football,
// Sportradar, Betgenius, The Odds API, football-data.org via server-side
// Supabase Edge Function, or clearly labeled DEMO MODE) plugs in without
// rewriting frontend UI code.
//
// IMPORTANT:
// - API keys are NEVER stored or read on the client.
// - Demo fixtures & odds are STRICTLY isolated inside DEMO MODE and visibly
//   marked `isDemoSample: true` / `isDemo: true` / `provider: 'DEMO'` so demo
//   data NEVER masquerades as live real-world bookmaker data.
// ============================================================================

export const SPORTSBOOK_SPORTS = [
  { key: 'live', labelKey: 'live' },
  { key: 'football', labelKey: 'football' },
  { key: 'tennis', labelKey: 'tennis' },
  { key: 'basketball', labelKey: 'basketball' },
  { key: 'hockey', labelKey: 'hockey' },
  { key: 'american_football', labelKey: 'american_football' },
  { key: 'volleyball', labelKey: 'volleyball' },
  { key: 'cricket', labelKey: 'cricket' },
  { key: 'table_tennis', labelKey: 'table_tennis' }
];

function pad2(n) {
  return String(n).padStart(2, '0');
}

function makeIsoOffset(minutesFromNow) {
  return new Date(Date.now() + minutesFromNow * 60000).toISOString();
}

function buildFootballDemoExtraMarkets(hName, aName, ml, totalLine = 2.5, isLive = false) {
  const hShort = String(hName || 'Home').split(' ').slice(0, 2).join(' ');
  const aShort = String(aName || 'Away').split(' ').slice(0, 2).join(' ');
  const pH = ml?.home ? 1 / ml.home : 0.44;
  const pD = ml?.draw ? 1 / ml.draw : 0.27;
  const pA = ml?.away ? 1 / ml.away : 0.29;
  const inv = (p) => Number(Math.max(1.06, Math.min(28, 0.93 / Math.max(0.03, p))).toFixed(2));
  const dc1X = inv(pH + pD);
  const dc12 = inv(pH + pA);
  const dcX2 = inv(pD + pA);
  const dnbH = inv(pH / Math.max(0.1, pH + pA));
  const dnbA = inv(pA / Math.max(0.1, pH + pA));
  const nextLbl = isLive ? 'Next Goal' : 'First Goal';
  return [
    {
      marketKey: 'DOUBLE_CHANCE', title: 'Double Chance', category: 'main',
      options: [
        { pick: '1X', label: `1X (${hShort} / Draw)`, odds: dc1X, line: null },
        { pick: '12', label: `12 (${hShort} / ${aShort})`, odds: dc12, line: null },
        { pick: 'X2', label: `X2 (Draw / ${aShort})`, odds: dcX2, line: null }
      ]
    },
    {
      marketKey: 'DRAW_NO_BET', title: 'Draw No Bet', category: 'main',
      options: [
        { pick: 'HOME', label: hShort, odds: dnbH, line: null },
        { pick: 'AWAY', label: aShort, odds: dnbA, line: null }
      ]
    },
    {
      marketKey: 'BTTS', title: 'Both Teams To Score', category: 'main',
      options: [
        { pick: 'YES', label: 'Yes', odds: 1.72, line: null },
        { pick: 'NO', label: 'No', odds: 2.08, line: null }
      ]
    },
    {
      marketKey: 'GOALS_OU', title: 'Total Goals (Over/Under)', category: 'goals',
      options: [
        { pick: 'OVER_1.5', label: 'Over 1.5', odds: 1.24, line: 1.5 },
        { pick: 'UNDER_1.5', label: 'Under 1.5', odds: 3.95, line: 1.5 },
        { pick: `OVER_${totalLine}`, label: `Over ${totalLine}`, odds: 1.84, line: totalLine },
        { pick: `UNDER_${totalLine}`, label: `Under ${totalLine}`, odds: 1.96, line: totalLine },
        { pick: 'OVER_3.5', label: 'Over 3.5', odds: 2.75, line: 3.5 },
        { pick: 'UNDER_3.5', label: 'Under 3.5', odds: 1.44, line: 3.5 },
        { pick: 'OVER_4.5', label: 'Over 4.5', odds: 4.65, line: 4.5 },
        { pick: 'UNDER_4.5', label: 'Under 4.5', odds: 1.18, line: 4.5 }
      ]
    },
    {
      marketKey: 'ASIAN_HANDICAP', title: 'Asian Handicap', category: 'main',
      options: [
        { pick: 'HOME_-0.5', label: `${hShort} -0.5`, odds: Number((ml?.home || 1.95).toFixed(2)), line: -0.5 },
        { pick: 'AWAY_+0.5', label: `${aShort} +0.5`, odds: dcX2, line: 0.5 },
        { pick: 'HOME_-1.5', label: `${hShort} -1.5`, odds: inv(pH * 0.55), line: -1.5 },
        { pick: 'AWAY_+1.5', label: `${aShort} +1.5`, odds: inv(1 - pH * 0.55), line: 1.5 }
      ]
    },
    {
      marketKey: 'EUROPEAN_HANDICAP', title: 'European Handicap (-1)', category: 'main',
      options: [
        { pick: 'HOME_-1', label: `${hShort} (-1)`, odds: inv(pH * 0.52), line: -1 },
        { pick: 'DRAW_-1', label: 'Handicap Draw (-1)', odds: 3.85, line: -1 },
        { pick: 'AWAY_+1', label: `${aShort} (+1)`, odds: dcX2, line: 1 }
      ]
    },
    {
      marketKey: 'CORRECT_SCORE', title: 'Correct Score', category: 'main',
      options: [
        { pick: '1-0', label: '1 - 0', odds: 7.50, line: null },
        { pick: '2-0', label: '2 - 0', odds: 9.00, line: null },
        { pick: '2-1', label: '2 - 1', odds: 8.20, line: null },
        { pick: '1-1', label: '1 - 1', odds: 6.40, line: null },
        { pick: '0-0', label: '0 - 0', odds: 10.50, line: null },
        { pick: '1-2', label: '1 - 2', odds: 11.00, line: null }
      ]
    },
    {
      marketKey: 'HT_FT', title: 'Half Time / Full Time', category: 'half',
      options: [
        { pick: '1/1', label: `${hShort} / ${hShort}`, odds: 2.95, line: null },
        { pick: 'X/1', label: `Draw / ${hShort}`, odds: 4.80, line: null },
        { pick: 'X/X', label: 'Draw / Draw', odds: 5.20, line: null },
        { pick: 'X/2', label: `Draw / ${aShort}`, odds: 7.40, line: null },
        { pick: '2/2', label: `${aShort} / ${aShort}`, odds: 6.10, line: null },
        { pick: '1/2', label: `${hShort} / ${aShort}`, odds: 24.00, line: null }
      ]
    },
    {
      marketKey: 'H1_RESULT', title: '1st Half Result', category: 'half',
      options: [
        { pick: 'HOME', label: hShort, odds: 2.45, line: null },
        { pick: 'DRAW', label: 'Draw', odds: 2.28, line: null },
        { pick: 'AWAY', label: aShort, odds: 4.10, line: null }
      ]
    },
    {
      marketKey: 'H2_RESULT', title: '2nd Half Result', category: 'half',
      options: [
        { pick: 'HOME', label: hShort, odds: 2.20, line: null },
        { pick: 'DRAW', label: 'Draw', odds: 2.55, line: null },
        { pick: 'AWAY', label: aShort, odds: 3.65, line: null }
      ]
    },
    // --- CORNERS ---
    {
      marketKey: 'CORNERS_OU', title: 'Total Corners (Over/Under)', category: 'corners',
      options: [
        { pick: 'OVER_7.5', label: 'Over 7.5', odds: 1.38, line: 7.5 },
        { pick: 'UNDER_7.5', label: 'Under 7.5', odds: 2.95, line: 7.5 },
        { pick: 'OVER_8.5', label: 'Over 8.5', odds: 1.62, line: 8.5 },
        { pick: 'UNDER_8.5', label: 'Under 8.5', odds: 2.25, line: 8.5 },
        { pick: 'OVER_9.5', label: 'Over 9.5', odds: 1.92, line: 9.5 },
        { pick: 'UNDER_9.5', label: 'Under 9.5', odds: 1.88, line: 9.5 },
        { pick: 'OVER_10.5', label: 'Over 10.5', odds: 2.40, line: 10.5 },
        { pick: 'UNDER_10.5', label: 'Under 10.5', odds: 1.56, line: 10.5 }
      ]
    },
    {
      marketKey: 'CORNERS_HANDICAP', title: 'Asian Corners Handicap', category: 'corners',
      options: [
        { pick: 'HOME_-1.5', label: `${hShort} -1.5`, odds: 1.94, line: -1.5 },
        { pick: 'AWAY_+1.5', label: `${aShort} +1.5`, odds: 1.86, line: 1.5 }
      ]
    },
    {
      marketKey: 'TEAM_HOME_CORNERS_OU', title: `${hShort} Total Corners`, category: 'corners',
      options: [
        { pick: 'OVER_4.5', label: 'Over 4.5', odds: 1.68, line: 4.5 },
        { pick: 'UNDER_4.5', label: 'Under 4.5', odds: 2.15, line: 4.5 },
        { pick: 'OVER_5.5', label: 'Over 5.5', odds: 2.20, line: 5.5 },
        { pick: 'UNDER_5.5', label: 'Under 5.5', odds: 1.65, line: 5.5 }
      ]
    },
    {
      marketKey: 'TEAM_AWAY_CORNERS_OU', title: `${aShort} Total Corners`, category: 'corners',
      options: [
        { pick: 'OVER_3.5', label: 'Over 3.5', odds: 1.72, line: 3.5 },
        { pick: 'UNDER_3.5', label: 'Under 3.5', odds: 2.08, line: 3.5 }
      ]
    },
    {
      marketKey: 'CORNERS_H1_OU', title: '1st Half Corners', category: 'corners',
      options: [
        { pick: 'OVER_4.5', label: 'Over 4.5', odds: 1.95, line: 4.5 },
        { pick: 'UNDER_4.5', label: 'Under 4.5', odds: 1.85, line: 4.5 }
      ]
    },
    {
      marketKey: 'CORNERS_H2_OU', title: '2nd Half Corners', category: 'corners',
      options: [
        { pick: 'OVER_4.5', label: 'Over 4.5', odds: 1.80, line: 4.5 },
        { pick: 'UNDER_4.5', label: 'Under 4.5', odds: 2.00, line: 4.5 }
      ]
    },
    {
      marketKey: 'NEXT_CORNER', title: 'Next Corner', category: 'corners',
      options: [
        { pick: 'HOME', label: hShort, odds: 1.76, line: null },
        { pick: 'AWAY', label: aShort, odds: 2.12, line: null },
        { pick: 'NONE', label: 'No Corner', odds: 15.00, line: null }
      ]
    },
    {
      marketKey: 'RACE_TO_CORNERS', title: 'Race to 5 Corners', category: 'corners',
      options: [
        { pick: 'HOME_5', label: hShort, odds: 1.68, line: 5 },
        { pick: 'AWAY_5', label: aShort, odds: 2.75, line: 5 },
        { pick: 'NEITHER_5', label: 'Neither', odds: 6.20, line: 5 }
      ]
    },
    {
      marketKey: 'CORNER_BANDS', title: 'Total Corner Bands', category: 'corners',
      options: [
        { pick: '0_8', label: '0 - 8', odds: 2.65, line: null },
        { pick: '9_11', label: '9 - 11', odds: 2.50, line: null },
        { pick: '12_PLUS', label: '12+', odds: 2.95, line: null }
      ]
    },
    // --- CARDS ---
    {
      marketKey: 'CARDS_OU', title: 'Total Cards (Over/Under)', category: 'cards',
      options: [
        { pick: 'OVER_3.5', label: 'Over 3.5', odds: 1.64, line: 3.5 },
        { pick: 'UNDER_3.5', label: 'Under 3.5', odds: 2.22, line: 3.5 },
        { pick: 'OVER_4.5', label: 'Over 4.5', odds: 2.18, line: 4.5 },
        { pick: 'UNDER_4.5', label: 'Under 4.5', odds: 1.67, line: 4.5 }
      ]
    },
    {
      marketKey: 'YELLOW_CARDS_OU', title: 'Total Yellow Cards', category: 'cards',
      options: [
        { pick: 'OVER_3.5', label: 'Over 3.5', odds: 1.74, line: 3.5 },
        { pick: 'UNDER_3.5', label: 'Under 3.5', odds: 2.06, line: 3.5 }
      ]
    },
    {
      marketKey: 'RED_CARD_YES_NO', title: 'Total Red Cards (Sent Off)', category: 'cards',
      options: [
        { pick: 'YES', label: 'Yes (1+ Red)', odds: 4.40, line: null },
        { pick: 'NO', label: 'No Red Card', odds: 1.19, line: null }
      ]
    },
    {
      marketKey: 'TEAM_HOME_CARDS_OU', title: `${hShort} Cards`, category: 'cards',
      options: [
        { pick: 'OVER_1.5', label: 'Over 1.5', odds: 1.78, line: 1.5 },
        { pick: 'UNDER_1.5', label: 'Under 1.5', odds: 2.02, line: 1.5 }
      ]
    },
    {
      marketKey: 'TEAM_AWAY_CARDS_OU', title: `${aShort} Cards`, category: 'cards',
      options: [
        { pick: 'OVER_1.5', label: 'Over 1.5', odds: 1.62, line: 1.5 },
        { pick: 'UNDER_1.5', label: 'Under 1.5', odds: 2.25, line: 1.5 }
      ]
    },
    {
      marketKey: 'FIRST_CARD', title: 'First Card', category: 'cards',
      options: [
        { pick: 'HOME', label: hShort, odds: 2.02, line: null },
        { pick: 'AWAY', label: aShort, odds: 1.84, line: null },
        { pick: 'NONE', label: 'No Card', odds: 14.00, line: null }
      ]
    },
    {
      marketKey: 'PLAYER_CARD', title: 'Player to Receive a Card', category: 'cards',
      options: [
        { pick: 'P_MID_H', label: `${hShort} Holding Mid`, odds: 2.85, line: null },
        { pick: 'P_CB_A', label: `${aShort} Center Back`, odds: 2.65, line: null },
        { pick: 'P_FB_A', label: `${aShort} Full Back`, odds: 3.10, line: null }
      ]
    },
    // --- GOALS & SCORERS ---
    {
      marketKey: 'FIRST_GOAL', title: nextLbl, category: 'goals',
      options: [
        { pick: 'HOME', label: hShort, odds: 1.66, line: null },
        { pick: 'AWAY', label: aShort, odds: 2.38, line: null },
        { pick: 'NONE', label: 'No Goal', odds: 9.80, line: null }
      ]
    },
    {
      marketKey: 'LAST_GOAL', title: 'Last Goal', category: 'goals',
      options: [
        { pick: 'HOME', label: hShort, odds: 1.72, line: null },
        { pick: 'AWAY', label: aShort, odds: 2.28, line: null },
        { pick: 'NONE', label: 'No Goal', odds: 9.80, line: null }
      ]
    },
    {
      marketKey: 'NEXT_GOAL_TIME', title: 'Next Goal Time', category: 'goals',
      options: [
        { pick: 'BEFORE_75', label: 'Before 75:00', odds: 1.78, line: null },
        { pick: '75_TO_FT', label: '75:00 - FT', odds: 3.15, line: null },
        { pick: 'NO_MORE', label: 'No More Goals', odds: 4.50, line: null }
      ]
    },
    {
      marketKey: 'TEAM_HOME_OU', title: `${hShort} Total Goals`, category: 'goals',
      options: [
        { pick: 'OVER_1.5', label: 'Over 1.5', odds: 1.88, line: 1.5 },
        { pick: 'UNDER_1.5', label: 'Under 1.5', odds: 1.92, line: 1.5 }
      ]
    },
    {
      marketKey: 'TEAM_AWAY_OU', title: `${aShort} Total Goals`, category: 'goals',
      options: [
        { pick: 'OVER_0.5', label: 'Over 0.5', odds: 1.48, line: 0.5 },
        { pick: 'UNDER_0.5', label: 'Under 0.5', odds: 2.60, line: 0.5 }
      ]
    },
    {
      marketKey: 'H1_GOALS_OU', title: '1st Half Total Goals', category: 'half',
      options: [
        { pick: 'OVER_0.5', label: 'Over 0.5', odds: 1.38, line: 0.5 },
        { pick: 'UNDER_0.5', label: 'Under 0.5', odds: 2.95, line: 0.5 },
        { pick: 'OVER_1.5', label: 'Over 1.5', odds: 2.62, line: 1.5 },
        { pick: 'UNDER_1.5', label: 'Under 1.5', odds: 1.48, line: 1.5 }
      ]
    },
    {
      marketKey: 'H2_GOALS_OU', title: '2nd Half Total Goals', category: 'half',
      options: [
        { pick: 'OVER_1.5', label: 'Over 1.5', odds: 2.02, line: 1.5 },
        { pick: 'UNDER_1.5', label: 'Under 1.5', odds: 1.80, line: 1.5 }
      ]
    },
    {
      marketKey: 'ANYTIME_SCORER', title: 'Anytime Goalscorer', category: 'scorers',
      options: [
        { pick: 'HOME_FW1', label: `${hShort} Striker (#9)`, odds: 2.15, line: null },
        { pick: 'HOME_WG1', label: `${hShort} Winger (#7)`, odds: 2.90, line: null },
        { pick: 'AWAY_FW1', label: `${aShort} Striker (#9)`, odds: 2.80, line: null },
        { pick: 'AWAY_MF1', label: `${aShort} Playmaker (#10)`, odds: 3.85, line: null }
      ]
    },
    {
      marketKey: 'FIRST_SCORER', title: 'First Goalscorer', category: 'scorers',
      options: [
        { pick: 'HOME_FW1', label: `${hShort} Striker (#9)`, odds: 4.80, line: null },
        { pick: 'HOME_WG1', label: `${hShort} Winger (#7)`, odds: 6.40, line: null },
        { pick: 'AWAY_FW1', label: `${aShort} Striker (#9)`, odds: 6.20, line: null }
      ]
    }
  ];
}

function buildMultiSportDemoExtras(sport, hName, aName, totalLine) {
  const h = String(hName || 'Home').split(' ').slice(0, 2).join(' ');
  const a = String(aName || 'Away').split(' ').slice(0, 2).join(' ');
  if (sport === 'basketball') {
    return [
      {
        marketKey: 'QUARTER_WINNER', title: 'Next Quarter Winner', category: 'period',
        options: [
          { pick: 'HOME', label: h, odds: 1.94, line: null },
          { pick: 'DRAW', label: 'Draw', odds: 11.50, line: null },
          { pick: 'AWAY', label: a, odds: 1.98, line: null }
        ]
      },
      {
        marketKey: 'SPREAD', title: 'Point Handicap', category: 'main',
        options: [
          { pick: 'HOME', label: `${h} -3.5`, odds: 1.91, line: -3.5 },
          { pick: 'AWAY', label: `${a} +3.5`, odds: 1.91, line: 3.5 }
        ]
      },
      {
        marketKey: 'TEAM_HOME_OU', title: `${h} Team Points`, category: 'props',
        options: [
          { pick: 'OVER_110.5', label: 'Over 110.5', odds: 1.87, line: 110.5 },
          { pick: 'UNDER_110.5', label: 'Under 110.5', odds: 1.95, line: 110.5 }
        ]
      },
      {
        marketKey: 'TEAM_AWAY_OU', title: `${a} Team Points`, category: 'props',
        options: [
          { pick: 'OVER_112.5', label: 'Over 112.5', odds: 1.90, line: 112.5 },
          { pick: 'UNDER_112.5', label: 'Under 112.5', odds: 1.92, line: 112.5 }
        ]
      }
    ];
  }
  if (sport === 'tennis') {
    return [
      {
        marketKey: 'SET_WINNER', title: 'Set Winner', category: 'period',
        options: [
          { pick: 'HOME', label: h, odds: 1.78, line: null },
          { pick: 'AWAY', label: a, odds: 2.04, line: null }
        ]
      },
      {
        marketKey: 'GOALS_OU', title: 'Total Games', category: 'main',
        options: [
          { pick: `OVER_${totalLine || 22.5}`, label: `Over ${totalLine || 22.5}`, odds: 1.88, line: totalLine || 22.5 },
          { pick: `UNDER_${totalLine || 22.5}`, label: `Under ${totalLine || 22.5}`, odds: 1.94, line: totalLine || 22.5 }
        ]
      },
      {
        marketKey: 'SPREAD', title: 'Game Handicap', category: 'main',
        options: [
          { pick: 'HOME', label: `${h} -2.5`, odds: 1.86, line: -2.5 },
          { pick: 'AWAY', label: `${a} +2.5`, odds: 1.96, line: 2.5 }
        ]
      },
      {
        marketKey: 'CORRECT_SET_SCORE', title: 'Correct Set Score', category: 'props',
        options: [
          { pick: '2-0', label: '2 - 0', odds: 2.65, line: null },
          { pick: '2-1', label: '2 - 1', odds: 3.70, line: null },
          { pick: '0-2', label: '0 - 2', odds: 3.55, line: null },
          { pick: '1-2', label: '1 - 2', odds: 4.30, line: null }
        ]
      }
    ];
  }
  if (sport === 'cricket') {
    return [
      {
        marketKey: 'GOALS_OU', title: 'Total Runs (1st Innings)', category: 'main',
        options: [
          { pick: `OVER_${totalLine || 168.5}`, label: `Over ${totalLine || 168.5}`, odds: 1.90, line: totalLine || 168.5 },
          { pick: `UNDER_${totalLine || 168.5}`, label: `Under ${totalLine || 168.5}`, odds: 1.90, line: totalLine || 168.5 }
        ]
      },
      {
        marketKey: 'TOP_BATSMAN', title: 'Top Batsman', category: 'scorers',
        options: [
          { pick: 'HOME_BAT1', label: `${h} Opener #1`, odds: 3.40, line: null },
          { pick: 'HOME_BAT2', label: `${h} Captain #3`, odds: 3.85, line: null },
          { pick: 'AWAY_BAT1', label: `${a} Opener #1`, odds: 3.60, line: null }
        ]
      },
      {
        marketKey: 'TOP_BOWLER', title: 'Top Bowler', category: 'props',
        options: [
          { pick: 'HOME_BWL1', label: `${h} Pace #1`, odds: 3.50, line: null },
          { pick: 'AWAY_BWL1', label: `${a} Spinner #1`, odds: 3.75, line: null }
        ]
      }
    ];
  }
  if (sport === 'volleyball') {
    return [
      {
        marketKey: 'SET_WINNER', title: '1st Set Winner', category: 'period',
        options: [
          { pick: 'HOME', label: h, odds: 1.84, line: null },
          { pick: 'AWAY', label: a, odds: 1.98, line: null }
        ]
      },
      {
        marketKey: 'GOALS_OU', title: 'Total Points', category: 'main',
        options: [
          { pick: `OVER_${totalLine || 182.5}`, label: `Over ${totalLine || 182.5}`, odds: 1.88, line: totalLine || 182.5 },
          { pick: `UNDER_${totalLine || 182.5}`, label: `Under ${totalLine || 182.5}`, odds: 1.94, line: totalLine || 182.5 }
        ]
      }
    ];
  }
  if (sport === 'hockey') {
    return [
      {
        marketKey: 'PERIOD_WINNER', title: '1st Period Winner', category: 'period',
        options: [
          { pick: 'HOME', label: h, odds: 2.55, line: null },
          { pick: 'DRAW', label: 'Draw', odds: 2.40, line: null },
          { pick: 'AWAY', label: a, odds: 3.10, line: null }
        ]
      },
      {
        marketKey: 'DRAW_NO_BET', title: 'Match Winner (Incl. OT)', category: 'main',
        options: [
          { pick: 'HOME', label: h, odds: 1.72, line: null },
          { pick: 'AWAY', label: a, odds: 2.16, line: null }
        ]
      }
    ];
  }
  if (sport === 'table_tennis') {
    return [
      {
        marketKey: 'GOALS_OU', title: 'Total Points', category: 'main',
        options: [
          { pick: `OVER_${totalLine || 74.5}`, label: `Over ${totalLine || 74.5}`, odds: 1.86, line: totalLine || 74.5 },
          { pick: `UNDER_${totalLine || 74.5}`, label: `Under ${totalLine || 74.5}`, odds: 1.94, line: totalLine || 74.5 }
        ]
      },
      {
        marketKey: 'SPREAD', title: 'Game Handicap', category: 'main',
        options: [
          { pick: 'HOME', label: `${h} -1.5`, odds: 1.88, line: -1.5 },
          { pick: 'AWAY', label: `${a} +1.5`, odds: 1.92, line: 1.5 }
        ]
      }
    ];
  }
  return [];
}

// Structured, clearly-labeled DEMO sample matches across ALL 7 sports
// (Live, Today, Tomorrow, Future, Featured, Finished)
export function getDemoAdapterMatches(sport = 'football') {
  const nowIso = new Date().toISOString();
  const mk = (id, sp, slug, lgName, country, flag, hName, aName, st, clock, hScore, aScore, ml, total = null, mins = 0, featured = false) => {
    const dt = new Date(Date.now() + mins * 60000);
    const isLive = st === 'in';
    const extras = sp === 'football'
      ? buildFootballDemoExtraMarkets(hName, aName, ml, total?.line || 2.5, isLive)
      : buildMultiSportDemoExtras(sp, hName, aName, total?.line);
    return {
      id: String(id),
      sport: sp,
      leagueSlug: slug,
      leagueName: lgName,
      leagueCountry: country,
      leagueFlag: flag,
      state: st,
      completed: st === 'post',
      statusDetail: isLive ? clock : (st === 'post' ? 'FT' : `${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`),
      clock: isLive ? clock : '',
      date: makeIsoOffset(mins),
      venue: `${country} Arena (DEMO)`,
      home: { id: `${id}-h`, name: hName, shortName: hName.split(' ').slice(0, 2).join(' '), logo: '', score: hScore },
      away: { id: `${id}-a`, name: aName, shortName: aName.split(' ').slice(0, 2).join(' '), logo: '', score: aScore },
      provider: 'demo',
      isFeatured: Boolean(featured),
      isDemoSample: true,
      odds: ml ? {
        moneyline: ml,
        total: total || null,
        spread: { home: { line: -0.5, odds: 1.92 }, away: { line: 0.5, odds: 1.88 } },
        extraMarkets: extras,
        provider: 'DEMO',
        isLive,
        isDemo: true,
        updatedAt: nowIso
      } : null
    };
  };

  const all = [
    // Football — Live
    mk('d-fb-101', 'football', 'uefa.champions', 'UEFA Champions League', 'Europe', '🇪🇺', 'Real Madrid', 'Arsenal', 'in', "64'", 2, 1, { home: 1.62, draw: 3.85, away: 5.10 }, { line: 3.5, over: 1.78, under: 2.02 }, -64, true),
    mk('d-fb-102', 'football', 'uefa.champions', 'UEFA Champions League', 'Europe', '🇪🇺', 'Barcelona', 'Bayern Munich', 'in', "38'", 1, 1, { home: 2.24, draw: 3.45, away: 3.05 }, { line: 3.5, over: 1.90, under: 1.90 }, -38, true),
    mk('d-fb-106', 'football', 'ita.1', 'Serie A', 'Italy', '🇮🇹', 'Inter Milan', 'AC Milan', 'in', "72'", 1, 0, { home: 1.48, draw: 4.10, away: 6.40 }, { line: 2.5, over: 2.15, under: 1.69 }, -72, true),
    mk('d-fb-107', 'football', 'irq.1', 'Iraq Stars League', 'Iraq', '🇮🇶', 'Al Zawraa', 'Al Quwa Al Jawiya', 'in', "54'", 1, 1, { home: 2.45, draw: 3.05, away: 2.95 }, { line: 2.5, over: 2.10, under: 1.72 }, -54, false),
    // Football — Today
    mk('d-fb-103', 'football', 'eng.1', 'Premier League', 'England', '🏴󠁧󠁢󠁥󠁮󠁧󠁿', 'Manchester City', 'Liverpool', 'pre', '', null, null, { home: 2.05, draw: 3.60, away: 3.35 }, { line: 2.5, over: 1.68, under: 2.18 }, 95, true),
    mk('d-fb-104', 'football', 'eng.1', 'Premier League', 'England', '🏴󠁧󠁢󠁥󠁮󠁧󠁿', 'Chelsea', 'Tottenham', 'pre', '', null, null, { home: 2.18, draw: 3.50, away: 3.15 }, { line: 2.5, over: 1.74, under: 2.08 }, 155, false),
    mk('d-fb-105', 'football', 'esp.1', 'La Liga', 'Spain', '🇪🇸', 'Atletico Madrid', 'Sevilla', 'pre', '', null, null, { home: 1.72, draw: 3.65, away: 4.85 }, { line: 2.5, over: 2.02, under: 1.80 }, 210, false),
    mk('d-fb-108', 'football', 'irq.1', 'Iraq Stars League', 'Iraq', '🇮🇶', 'Erbil SC', 'Al Shorta', 'pre', '', null, null, { home: 3.30, draw: 3.15, away: 2.18 }, { line: 2.5, over: 2.05, under: 1.76 }, 120, false),
    // Football — Tomorrow & Future
    mk('d-fb-109', 'football', 'ger.1', 'Bundesliga', 'Germany', '🇩🇪', 'Bayer Leverkusen', 'Borussia Dortmund', 'pre', '', null, null, { home: 1.92, draw: 3.70, away: 3.75 }, { line: 3.5, over: 2.05, under: 1.78 }, 1560, false),
    mk('d-fb-110', 'football', 'fra.1', 'Ligue 1', 'France', '🇫🇷', 'PSG', 'Marseille', 'pre', '', null, null, { home: 1.48, draw: 4.65, away: 6.10 }, { line: 3.5, over: 2.18, under: 1.68 }, 3000, false),
    // Football — Finished
    mk('d-fb-111', 'football', 'eng.1', 'Premier League', 'England', '🏴󠁧󠁢󠁥󠁮󠁧󠁿', 'Newcastle Utd', 'Aston Villa', 'post', 'FT', 2, 1, { home: 2.12, draw: 3.45, away: 3.30 }, { line: 2.5, over: 1.78, under: 2.02 }, -210, false),

    // Basketball
    mk('d-bb-201', 'basketball', 'usa.nba', 'NBA', 'USA', '🇺🇸', 'LA Lakers', 'Boston Celtics', 'in', 'Q3 06:14', 78, 81, { home: 2.28, draw: null, away: 1.66 }, { line: 224.5, over: 1.91, under: 1.91 }, -65, true),
    mk('d-bb-202', 'basketball', 'usa.nba', 'NBA', 'USA', '🇺🇸', 'NY Knicks', 'SA Spurs', 'pre', '', null, null, { home: 2.65, draw: null, away: 1.50 }, { line: 218.5, over: 1.88, under: 1.94 }, 140, false),
    mk('d-bb-203', 'basketball', 'euroleague', 'EuroLeague', 'Europe', '🇪🇺', 'Fenerbahce', 'Real Madrid Bal.', 'pre', '', null, null, { home: 1.84, draw: null, away: 1.98 }, { line: 164.5, over: 1.90, under: 1.92 }, 1500, false),

    // Tennis
    mk('d-tn-301', 'tennis', 'atp.masters', 'ATP Tour', 'World', '🎾', 'C. Alcaraz', 'J. Sinner', 'in', 'Set 2 • 4:3', 1, 0, { home: 1.74, draw: null, away: 2.12 }, { line: 22.5, over: 1.88, under: 1.94 }, -50, true),
    mk('d-tn-302', 'tennis', 'wta.tour', 'WTA 1000', 'World', '🎾', 'I. Swiatek', 'A. Sabalenka', 'pre', '', null, null, { home: 1.92, draw: null, away: 1.90 }, { line: 21.5, over: 1.86, under: 1.96 }, 195, false),

    // Volleyball
    mk('d-vb-401', 'volleyball', 'cev.cl', 'CEV Champions League', 'Europe', '🏐', 'Trentino Volley', 'Jastrzebski', 'in', 'Set 3 • 14:12', 1, 1, { home: 1.82, draw: null, away: 1.98 }, { line: 182.5, over: 1.88, under: 1.94 }, -42, false),
    mk('d-vb-402', 'volleyball', 'cev.cl', 'CEV Champions League', 'Europe', '🏐', 'Perugia', 'Zaksa Kedzierzyn', 'pre', '', null, null, { home: 1.56, draw: null, away: 2.40 }, { line: 179.5, over: 1.90, under: 1.90 }, 1680, false),

    // Hockey
    mk('d-hk-501', 'hockey', 'nhl', 'NHL', 'USA', '🏒', 'NY Rangers', 'Toronto Maple Leafs', 'in', 'P2 11:08', 2, 1, { home: 1.92, draw: 3.95, away: 3.15 }, { line: 5.5, over: 1.84, under: 1.96 }, -48, false),
    mk('d-hk-502', 'hockey', 'nhl', 'NHL', 'USA', '🏒', 'Edmonton Oilers', 'Florida Panthers', 'pre', '', null, null, { home: 2.08, draw: 4.00, away: 2.88 }, { line: 6.5, over: 1.94, under: 1.86 }, 240, false),

    // American Football
    mk('d-af-801', 'american_football', 'usa.nfl', 'NFL', 'USA', '🏈', 'Kansas City Chiefs', 'Buffalo Bills', 'in', 'Q3 08:22', 21, 17, { home: 1.72, draw: null, away: 2.18 }, { line: 48.5, over: 1.90, under: 1.90 }, -55, true),
    mk('d-af-802', 'american_football', 'usa.nfl', 'NFL', 'USA', '🏈', 'San Francisco 49ers', 'Philadelphia Eagles', 'pre', '', null, null, { home: 1.95, draw: null, away: 1.88 }, { line: 45.5, over: 1.88, under: 1.92 }, 260, false),

    // Cricket
    mk('d-cr-701', 'cricket', 'icc.t20', 'ICC T20 Series', 'World', '🏏', 'India', 'Australia', 'in', '14.2 ov • 128/3', 128, 0, { home: 1.58, draw: null, away: 2.42 }, { line: 172.5, over: 1.90, under: 1.90 }, -70, true),
    mk('d-cr-702', 'cricket', 'icc.t20', 'ICC T20 Series', 'World', '🏏', 'England', 'Pakistan', 'pre', '', null, null, { home: 1.80, draw: null, away: 2.04 }, { line: 166.5, over: 1.88, under: 1.92 }, 200, false),

    // Table Tennis
    mk('d-tt-601', 'table_tennis', 'wtt', 'WTT Star Contender', 'World', '🏓', 'F. Zhendong', 'T. Moregard', 'in', 'Set 4 • 8:6', 2, 1, { home: 1.42, draw: null, away: 2.80 }, { line: 74.5, over: 1.86, under: 1.94 }, -25, false),
    mk('d-tt-602', 'table_tennis', 'wtt', 'WTT Star Contender', 'World', '🏓', 'W. Chuqin', 'H. Calderano', 'pre', '', null, null, { home: 1.52, draw: null, away: 2.55 }, { line: 72.5, over: 1.90, under: 1.90 }, 110, false)
  ];

  if (sport === 'live') return all.filter((m) => m.state === 'in');
  if (sport === 'all' || sport === 'overview') return all;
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
        const matches = getDemoAdapterMatches(sport);
        return {
          matches,
          failedLeagues: [],
          fetchedAt: new Date().toISOString(),
          viaBackendProxy: false,
          adapter: 'demo',
          isDemo: true,
          totalAvailable: matches.length,
          withOddsCount: matches.filter((m) => Boolean(m.odds?.moneyline)).length
        };
      }
      const res = await liveFetchBoard(params);
      return { ...res, adapter: 'live', isDemo: false };
    },
    async fetchMatchDetail(leagueSlug, matchId, forceFresh = false, hintMatch = null) {
      const mode = typeof getMode === 'function' ? getMode() : 'live';
      if (mode === 'demo' && String(matchId).startsWith('d-')) {
        const allDemo = getDemoAdapterMatches('all');
        const m = allDemo.find((x) => x.id === String(matchId));
        if (!m) throw new Error('Match not found');
        const relatedMatches = allDemo
          .filter((x) => x.id !== m.id && (x.sport === m.sport || x.leagueSlug === m.leagueSlug))
          .slice(0, 4);
        const isFb = m.sport === 'football';
        return {
          id: m.id,
          sport: m.sport,
          state: m.state,
          completed: m.completed,
          clock: m.clock,
          statusDetail: m.statusDetail,
          home: m.home,
          away: m.away,
          provider: 'demo',
          isDemoSample: true,
          stats: isFb ? [
            { labelKey: 'possession', home: '56', away: '44', homeNum: 56, awayNum: 44, suffix: '%' },
            { labelKey: 'shots', home: '13', away: '9', homeNum: 13, awayNum: 9, suffix: '' },
            { labelKey: 'shotsOnTarget', home: '6', away: '4', homeNum: 6, awayNum: 4, suffix: '' },
            { labelKey: 'corners', home: '6', away: '4', homeNum: 6, awayNum: 4, suffix: '' },
            { labelKey: 'offsides', home: '2', away: '1', homeNum: 2, awayNum: 1, suffix: '' },
            { labelKey: 'yellowCards', home: '2', away: '2', homeNum: 2, awayNum: 2, suffix: '' },
            { labelKey: 'fouls', home: '9', away: '11', homeNum: 9, awayNum: 11, suffix: '' }
          ] : [
            { labelKey: 'shots', home: String(m.home.score ?? 0), away: String(m.away.score ?? 0), homeNum: Number(m.home.score ?? 1), awayNum: Number(m.away.score ?? 1), suffix: '' }
          ],
          halfCorners: isFb
            ? { available: true, exactMatch: true, home: { h1: 3, h2: 3, total: 6 }, away: { h1: 2, h2: 2, total: 4 } }
            : { available: false },
          pitchEvents: isFb && m.state === 'in' ? [
            { clock: m.clock || "58'", type: 'attack', side: 'home', label: 'Dangerous Attack (DEMO)', text: `${m.home.name} attacking final third`, x: 78, y: 44 },
            { clock: "44'", type: 'corner', side: 'away', label: 'Corner (DEMO)', text: `Corner kick for ${m.away.name}`, x: 6, y: 90 }
          ] : [],
          keyEvents: isFb ? [
            { clock: "18'", type: 'Goal (DEMO)', player: `${m.home.shortName} #9`, teamName: m.home.name, isGoal: true, isHome: true },
            { clock: "31'", type: 'Yellow Card (DEMO)', player: `${m.away.shortName} #6`, teamName: m.away.name, isYellow: true, isHome: false },
            { clock: "41'", type: 'Goal (DEMO)', player: `${m.away.shortName} #11`, teamName: m.away.name, isGoal: true, isHome: false },
            { clock: "57'", type: 'Substitution (DEMO)', player: `${m.home.shortName} #18`, teamName: m.home.name, isHome: true }
          ] : [],
          lineups: isFb ? {
            home: {
              formation: '4-3-3',
              starters: [
                { jersey: '1', name: 'GK (DEMO)', position: 'GK' },
                { jersey: '4', name: 'CB Captain', position: 'DF' },
                { jersey: '8', name: 'Midfielder #8', position: 'MF' },
                { jersey: '9', name: 'Striker #9', position: 'FW' },
                { jersey: '7', name: 'Winger #7', position: 'FW' }
              ],
              bench: [{ jersey: '18', name: 'Sub Forward', position: 'FW' }]
            },
            away: {
              formation: '4-2-3-1',
              starters: [
                { jersey: '1', name: 'GK (DEMO)', position: 'GK' },
                { jersey: '5', name: 'Defender #5', position: 'DF' },
                { jersey: '6', name: 'Holding Mid #6', position: 'MF' },
                { jersey: '10', name: 'Playmaker #10', position: 'MF' },
                { jersey: '9', name: 'Striker #9', position: 'FW' }
              ],
              bench: [{ jersey: '20', name: 'Sub Mid', position: 'MF' }]
            }
          } : { home: { formation: '', starters: [], bench: [] }, away: { formation: '', starters: [], bench: [] } },
          relatedMatches,
          odds: m.odds
        };
      }
      return liveFetchDetail(leagueSlug, matchId, forceFresh, hintMatch);
    }
  };
}
