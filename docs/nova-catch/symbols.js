// ============================================================================
// Nova Catch — 100% Original Inline SVG Symbols & Brand Emblem
// Custom-designed aquatic artwork (NO copyrighted Pragmatic Play sprites).
// ============================================================================

export function renderLogoSvg() {
  return `<svg class="nc-logo-svg" viewBox="0 0 300 112" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Nova Catch">
    <defs>
      <linearGradient id="ncGold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#fef08a"/>
        <stop offset="50%" stop-color="#f59e0b"/>
        <stop offset="100%" stop-color="#b45309"/>
      </linearGradient>
      <linearGradient id="ncAqua" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#67e8f9"/>
        <stop offset="100%" stop-color="#0284c7"/>
      </linearGradient>
      <linearGradient id="ncBass" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#34d399"/>
        <stop offset="55%" stop-color="#059669"/>
        <stop offset="100%" stop-color="#064e3b"/>
      </linearGradient>
      <filter id="ncDrop" x="-15%" y="-15%" width="130%" height="140%">
        <feDropShadow dx="0" dy="3" stdDeviation="2.5" flood-color="#000" flood-opacity="0.55"/>
      </filter>
    </defs>
    <!-- Crest Arc -->
    <ellipse cx="150" cy="40" rx="58" ry="30" fill="#0c4a6e" fill-opacity="0.72" stroke="url(#ncGold)" stroke-width="3"/>
    <!-- Leaping Original Reef Bass -->
    <g filter="url(#ncDrop)" transform="translate(150,36) rotate(-14)">
      <path d="M-34,4 C-22,-18 14,-20 34,-2 C20,16 -14,20 -34,4 Z" fill="url(#ncBass)" stroke="#a7f3d0" stroke-width="1.6"/>
      <path d="M-34,4 L-48,-8 L-44,4 L-48,16 Z" fill="#047857" stroke="#6ee7b7" stroke-width="1.2"/>
      <path d="M-8,-14 L4,-24 L14,-11 Z" fill="#facc15" stroke="#b45309" stroke-width="1"/>
      <circle cx="18" cy="-3" r="4" fill="#fef08a"/>
      <circle cx="19" cy="-3" r="2" fill="#0f172a"/>
      <path d="M2,0 Q10,6 22,5" fill="none" stroke="#d1fae5" stroke-width="1.5" stroke-linecap="round"/>
    </g>
    <!-- Main Wordmark -->
    <g filter="url(#ncDrop)">
      <text x="150" y="79" text-anchor="middle" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-weight="900" font-size="38" letter-spacing="1.5" fill="url(#ncGold)" stroke="#451a03" stroke-width="5" paint-order="stroke fill">NOVA</text>
      <rect x="82" y="83" width="136" height="23" rx="11.5" fill="url(#ncAqua)" stroke="#082f49" stroke-width="2.5"/>
      <text x="150" y="99" text-anchor="middle" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-weight="900" font-size="14.5" letter-spacing="3" fill="#ffffff" stroke="#0c4a6e" stroke-width="2.5" paint-order="stroke fill">CATCH</text>
    </g>
  </svg>`;
}

export function renderSymbolSvg(symbolId, opts = {}) {
  const moneyMult = opts.moneyMult || null;
  const currency = opts.currency || '$';
  const totalBet = Number(opts.totalBet || 1);

  switch (symbolId) {
    case 'yacht':
      return `<svg class="nc-sym-svg" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="ncBoatHull" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#f43f5e"/><stop offset="100%" stop-color="#881337"/>
          </linearGradient>
        </defs>
        <rect x="6" y="6" width="88" height="88" rx="16" fill="rgba(14,165,233,0.18)" stroke="rgba(253,224,71,0.55)" stroke-width="2"/>
        <path d="M12,68 Q30,62 50,68 T88,68 L88,82 Q70,88 50,82 T12,82 Z" fill="#0284c7" opacity="0.7"/>
        <path d="M16,58 L36,34 L68,34 L82,52 L88,58 L76,70 L24,70 Z" fill="url(#ncBoatHull)" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M36,34 L50,20 L66,20 L74,34 Z" fill="#f8fafc" stroke="#0f172a" stroke-width="2"/>
        <path d="M41,31 L50,24 L62,24 L67,31 Z" fill="#38bdf8"/>
        <rect x="26" y="57" width="48" height="4" rx="2" fill="#facc15"/>
        <circle cx="26" cy="64" r="3" fill="#fef08a"/>
        <path d="M14,72 Q28,68 42,72" fill="none" stroke="#e0f2fe" stroke-width="3" stroke-linecap="round"/>
      </svg>`;

    case 'rod':
      return `<svg class="nc-sym-svg" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        <rect x="8" y="8" width="84" height="84" rx="16" fill="rgba(251,191,36,0.14)" stroke="rgba(251,191,36,0.45)" stroke-width="2"/>
        <line x1="20" y1="80" x2="78" y2="20" stroke="#78350f" stroke-width="7" stroke-linecap="round"/>
        <line x1="22" y1="78" x2="78" y2="20" stroke="#fbbf24" stroke-width="3" stroke-linecap="round"/>
        <circle cx="38" cy="62" r="11" fill="#e2e8f0" stroke="#334155" stroke-width="2.5"/>
        <circle cx="38" cy="62" r="5" fill="#f59e0b"/>
        <line x1="38" y1="62" x2="50" y2="56" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
        <path d="M78,20 Q84,48 72,66" fill="none" stroke="#e0f2fe" stroke-width="2" stroke-dasharray="3 2"/>
        <path d="M68,66 Q72,76 78,70 Q80,64 74,64" fill="none" stroke="#facc15" stroke-width="3" stroke-linecap="round"/>
      </svg>`;

    case 'lure':
      return `<svg class="nc-sym-svg" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="32" cy="38" rx="22" ry="9" transform="rotate(-24 32 38)" fill="#67e8f9" fill-opacity="0.78" stroke="#0e7490" stroke-width="2"/>
        <ellipse cx="68" cy="38" rx="22" ry="9" transform="rotate(24 68 38)" fill="#67e8f9" fill-opacity="0.78" stroke="#0e7490" stroke-width="2"/>
        <ellipse cx="33" cy="54" rx="18" ry="7" transform="rotate(14 33 54)" fill="#a5f3fc" fill-opacity="0.72" stroke="#0369a1" stroke-width="1.8"/>
        <ellipse cx="67" cy="54" rx="18" ry="7" transform="rotate(-14 67 54)" fill="#a5f3fc" fill-opacity="0.72" stroke="#0369a1" stroke-width="1.8"/>
        <rect x="46" y="28" width="8" height="54" rx="4" fill="#f59e0b" stroke="#451a03" stroke-width="2"/>
        <circle cx="50" cy="24" r="9" fill="#10b981" stroke="#064e3b" stroke-width="2"/>
        <circle cx="46" cy="22" r="2.8" fill="#fef08a"/>
        <circle cx="54" cy="22" r="2.8" fill="#fef08a"/>
        <line x1="46" y1="42" x2="54" y2="42" stroke="#451a03" stroke-width="2"/>
        <line x1="46" y1="54" x2="54" y2="54" stroke="#451a03" stroke-width="2"/>
        <line x1="46" y1="66" x2="54" y2="66" stroke="#451a03" stroke-width="2"/>
      </svg>`;

    case 'tackle':
      return `<svg class="nc-sym-svg" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        <path d="M36,28 C36,16 64,16 64,28" fill="none" stroke="#1e293b" stroke-width="6" stroke-linecap="round"/>
        <rect x="16" y="34" width="68" height="48" rx="9" fill="#ef4444" stroke="#7f1d1d" stroke-width="3"/>
        <rect x="16" y="28" width="68" height="16" rx="6" fill="#0ea5e9" stroke="#0c4a6e" stroke-width="2.5"/>
        <rect x="42" y="38" width="16" height="12" rx="3" fill="#facc15" stroke="#78350f" stroke-width="2"/>
        <line x1="16" y1="58" x2="84" y2="58" stroke="#991b1b" stroke-width="2.5"/>
        <circle cx="30" cy="70" r="5" fill="#fde047"/>
        <circle cx="70" cy="70" r="5" fill="#34d399"/>
      </svg>`;

    case 'fish': {
      const m = Number(moneyMult || 2);
      const valText = formatShortMoney(totalBet * m, currency);
      const tierColor = m >= 15 ? ['#f43f5e', '#fb923c'] : m >= 10 ? ['#22c55e', '#facc15'] : ['#14b8a6', '#fde047'];
      const scale = m >= 15 ? 1.08 : m >= 10 ? 0.96 : 0.84;
      return `<svg class="nc-sym-svg nc-sym-fish" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="ncFishBg_${m}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#fef08a"/>
            <stop offset="55%" stop-color="#f59e0b"/>
            <stop offset="100%" stop-color="#d97706"/>
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="92" height="92" rx="14" fill="url(#ncFishBg_${m})" stroke="#78350f" stroke-width="2.5"/>
        <g transform="translate(50,42) scale(${scale})">
          <path d="M-24,0 C-14,-16 14,-16 26,0 C14,16 -14,16 -24,0 Z" fill="${tierColor[0]}" stroke="#0f172a" stroke-width="2.4"/>
          <path d="M-24,0 L-36,-11 L-32,0 L-36,11 Z" fill="${tierColor[1]}" stroke="#0f172a" stroke-width="2"/>
          <path d="M-4,-11 L4,-20 L12,-10 Z" fill="${tierColor[1]}" stroke="#0f172a" stroke-width="1.8"/>
          <circle cx="13" cy="-3" r="4" fill="#fff"/>
          <circle cx="14" cy="-3" r="2" fill="#0f172a"/>
        </g>
        <rect x="8" y="67" width="84" height="23" rx="8" fill="rgba(15,23,42,0.82)"/>
        <text x="50" y="83" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-weight="900" font-size="14.5" fill="#fef08a" letter-spacing="0.2">${valText}</text>
      </svg>`;
    }

    case 'scatter':
      return `<svg class="nc-sym-svg" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="ncScatGlow" cx="50%" cy="45%" r="52%">
            <stop offset="0%" stop-color="#fde047"/>
            <stop offset="65%" stop-color="#0ea5e9"/>
            <stop offset="100%" stop-color="#082f49"/>
          </radialGradient>
        </defs>
        <circle cx="50" cy="48" r="43" fill="url(#ncScatGlow)" stroke="#fef08a" stroke-width="3.2"/>
        <g transform="translate(50,43) rotate(-18)">
          <path d="M-28,2 C-16,-16 14,-16 28,-2 C16,15 -14,17 -28,2 Z" fill="#10b981" stroke="#022c22" stroke-width="2.6"/>
          <path d="M-28,2 L-40,-9 L-36,2 L-40,13 Z" fill="#34d399" stroke="#022c22" stroke-width="2"/>
          <path d="M-4,-11 L5,-22 L13,-10 Z" fill="#facc15" stroke="#78350f" stroke-width="1.8"/>
          <circle cx="15" cy="-2" r="4" fill="#fef08a"/>
          <circle cx="16" cy="-2" r="2" fill="#0f172a"/>
        </g>
        <rect x="8" y="69" width="84" height="22" rx="11" fill="#0f172a" stroke="#facc15" stroke-width="2.2"/>
        <text x="50" y="84" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-weight="900" font-size="13" letter-spacing="1.6" fill="#fde047">BONUS</text>
      </svg>`;

    case 'wild':
      return `<svg class="nc-sym-svg" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="ncWildBg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#38bdf8"/>
            <stop offset="100%" stop-color="#1e3a8a"/>
          </linearGradient>
        </defs>
        <rect x="5" y="5" width="90" height="90" rx="15" fill="url(#ncWildBg)" stroke="#facc15" stroke-width="3.2"/>
        <!-- Yellow Rain Slicker Shoulders -->
        <path d="M18,90 Q50,62 82,90 Z" fill="#facc15" stroke="#78350f" stroke-width="2.4"/>
        <!-- Original Bearded Captain Head -->
        <circle cx="50" cy="48" r="18" fill="#fdba74" stroke="#7c2d12" stroke-width="2"/>
        <path d="M33,48 Q33,70 50,70 Q67,70 67,48 Q58,56 50,55 Q42,56 33,48 Z" fill="#451a03"/>
        <circle cx="43" cy="44" r="2.4" fill="#0f172a"/>
        <circle cx="57" cy="44" r="2.4" fill="#0f172a"/>
        <path d="M45,57 Q50,61 55,57" fill="none" stroke="#fef3c7" stroke-width="2" stroke-linecap="round"/>
        <!-- Navy Captain Cap -->
        <path d="M28,36 Q50,16 72,36 Z" fill="#0f172a" stroke="#facc15" stroke-width="2"/>
        <path d="M28,36 L74,36 L68,41 L32,41 Z" fill="#1e293b"/>
        <circle cx="50" cy="28" r="4" fill="#facc15"/>
        <!-- Trophy Fish Held -->
        <g transform="translate(74,64) rotate(-25) scale(0.55)">
          <ellipse cx="0" cy="0" rx="22" ry="11" fill="#34d399" stroke="#022c22" stroke-width="3"/>
          <path d="M-20,0 L-32,-9 L-32,9 Z" fill="#facc15"/>
        </g>
        <rect x="12" y="72" width="76" height="20" rx="10" fill="#b91c1c" stroke="#fef08a" stroke-width="2"/>
        <text x="50" y="86.5" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-weight="900" font-size="13" letter-spacing="2" fill="#fef08a">WILD</text>
      </svg>`;

    case 'A':
      return renderCardGlyph('A', '#c084fc', '#581c87');
    case 'K':
      return renderCardGlyph('K', '#38bdf8', '#0c4a6e');
    case 'Q':
      return renderCardGlyph('Q', '#fb7185', '#881337');
    case 'J':
      return renderCardGlyph('J', '#4ade80', '#14532d');
    case '10':
    default:
      return renderCardGlyph('10', '#fde047', '#92400e');
  }
}

function renderCardGlyph(label, topColor, strokeColor) {
  const fs = label === '10' ? 54 : 66;
  return `<svg class="nc-sym-svg" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="ncGlyph_${label}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="28%" stop-color="${topColor}"/>
        <stop offset="100%" stop-color="${strokeColor}"/>
      </linearGradient>
    </defs>
    <text x="50" y="74" text-anchor="middle" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-weight="900" font-size="${fs}" fill="url(#ncGlyph_${label})" stroke="#0f172a" stroke-width="6" paint-order="stroke fill">${label}</text>
    <circle cx="28" cy="24" r="3" fill="rgba(255,255,255,0.65)"/>
    <circle cx="74" cy="78" r="2.2" fill="rgba(255,255,255,0.45)"/>
  </svg>`;
}

export function formatShortMoney(val, currency = '$') {
  const n = Number(val || 0);
  if (n >= 1000) return `${currency}${Math.round(n).toLocaleString('en-US')}`;
  return `${currency}${n.toFixed(2)}`;
}
