/**
 * robots.js — Composable SVG robot parts library
 *
 * All parts are designed against a fixed 200×260 coordinate space so any
 * head/body/arms/legs combo snaps together. Chunky shapes, thick strokes,
 * solid fills — built to read clearly on an iPad for a 4-year-old.
 *
 * Anchor contract (do not drift):
 *   Head  → centered x=100, occupies roughly y=10..80, neck stub reaches y≈86
 *   Body  → centered x=100, y=80..180, includes .robot-belly drop-zone rect
 *   Arms  → shoulder line y≈95, left arm x<60, right arm x>140 (drawn behind body)
 *   Legs  → hip line y≈175, feet land by y≈250 (drawn behind body)
 *
 * Styling hooks for CSS:
 *   --robot-color   primary panels (set inline by buildRobotSVG)
 *   --robot-accent  darker trim (computed by darken(), set inline)
 *   .robot-eye      each eye is a <g> so CSS can droop/glow the whole unit
 *   .robot-belly    gear drop target
 *   .broken         added to root <svg> when robot needs fixing
 */

// ═══════════════════════════════════════════════════════════════════════════
//  COLORS
// ═══════════════════════════════════════════════════════════════════════════

/** Six bright, high-contrast hues. All pass ~4.5:1 against the dark accent. */
export const COLORS = [
  '#FF5252', // cherry red
  '#4ECDC4', // teal
  '#FFD93D', // sunny yellow
  '#6BCF7F', // fresh green
  '#A78BFA', // soft purple
  '#FF8C42', // tangerine
];

// ═══════════════════════════════════════════════════════════════════════════
//  HEADS — y: 10..80, neck stub extends to ~86 to overlap body top
// ═══════════════════════════════════════════════════════════════════════════

export const HEADS = [
  {
    id: 'head_round',
    rarity: 1,
    svg: `<g>
      <rect x="90" y="70" width="20" height="18" rx="4" fill="var(--robot-accent)"/>
      <circle cx="100" cy="45" r="34" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="4"/>
      <ellipse cx="100" cy="48" rx="26" ry="22" fill="var(--robot-accent)"/>
      <g class="robot-eye">
        <circle cx="88" cy="44" r="8" fill="#FFF"/>
        <circle cx="88" cy="44" r="4" fill="#222"/>
      </g>
      <g class="robot-eye">
        <circle cx="112" cy="44" r="8" fill="#FFF"/>
        <circle cx="112" cy="44" r="4" fill="#222"/>
      </g>
      <rect x="92" y="58" width="16" height="4" rx="2" fill="#222"/>
    </g>`,
  },

  {
    id: 'head_tv',
    rarity: 1,
    svg: `<g>
      <rect x="90" y="70" width="20" height="18" rx="4" fill="var(--robot-accent)"/>
      <rect x="64" y="14" width="72" height="62" rx="10" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="4"/>
      <rect x="72" y="22" width="56" height="40" rx="6" fill="var(--robot-accent)"/>
      <g class="robot-eye">
        <circle cx="86" cy="42" r="7" fill="#FFF"/>
        <circle cx="86" cy="42" r="3.5" fill="#222"/>
      </g>
      <g class="robot-eye">
        <circle cx="114" cy="42" r="7" fill="#FFF"/>
        <circle cx="114" cy="42" r="3.5" fill="#222"/>
      </g>
      <circle cx="82" cy="68" r="4" fill="var(--robot-accent)"/>
      <circle cx="100" cy="68" r="4" fill="var(--robot-accent)"/>
      <circle cx="118" cy="68" r="4" fill="var(--robot-accent)"/>
    </g>`,
  },

  {
    id: 'head_antenna',
    rarity: 2,
    svg: `<g>
      <rect x="90" y="70" width="20" height="18" rx="4" fill="var(--robot-accent)"/>
      <line x1="86" y1="26" x2="78" y2="8" stroke="var(--robot-accent)" stroke-width="4" stroke-linecap="round"/>
      <line x1="114" y1="26" x2="122" y2="8" stroke="var(--robot-accent)" stroke-width="4" stroke-linecap="round"/>
      <circle cx="78" cy="8" r="6" fill="#FFD93D"/>
      <circle cx="122" cy="8" r="6" fill="#FFD93D"/>
      <rect x="68" y="22" width="64" height="54" rx="16" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="4"/>
      <rect x="72" y="38" width="56" height="20" rx="10" fill="var(--robot-accent)"/>
      <g class="robot-eye">
        <circle cx="86" cy="48" r="7" fill="#FFF"/>
        <circle cx="86" cy="48" r="3.5" fill="#222"/>
      </g>
      <g class="robot-eye">
        <circle cx="114" cy="48" r="7" fill="#FFF"/>
        <circle cx="114" cy="48" r="3.5" fill="#222"/>
      </g>
    </g>`,
  },

  {
    id: 'head_crown',
    rarity: 3,
    svg: `<g>
      <rect x="90" y="72" width="20" height="16" rx="4" fill="var(--robot-accent)"/>
      <ellipse cx="100" cy="50" rx="36" ry="30" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="4"/>
      <path d="M 74 26 L 78 8 L 88 20 L 100 4 L 112 20 L 122 8 L 126 26 Z" fill="#FFD93D" stroke="#E8A317" stroke-width="3" stroke-linejoin="round"/>
      <rect x="74" y="24" width="52" height="6" rx="2" fill="#FFD93D" stroke="#E8A317" stroke-width="2"/>
      <circle cx="100" cy="16" r="4" fill="#FF5252"/>
      <circle cx="85" cy="18" r="3" fill="#4ECDC4"/>
      <circle cx="115" cy="18" r="3" fill="#4ECDC4"/>
      <g class="robot-eye">
        <circle cx="86" cy="48" r="9" fill="#FFF"/>
        <circle cx="86" cy="48" r="4.5" fill="#222"/>
        <circle cx="88" cy="46" r="2" fill="#FFF"/>
      </g>
      <g class="robot-eye">
        <circle cx="114" cy="48" r="9" fill="#FFF"/>
        <circle cx="114" cy="48" r="4.5" fill="#222"/>
        <circle cx="116" cy="46" r="2" fill="#FFF"/>
      </g>
      <path d="M 88 62 Q 100 70 112 62" stroke="#222" stroke-width="3" fill="none" stroke-linecap="round"/>
    </g>`,
  },
];

// ═══════════════════════════════════════════════════════════════════════════
//  BODIES — y: 80..180. Every body MUST expose a .robot-belly rect.
//  Belly rect is the drag-drop zone for gears; game reads its live geometry.
// ═══════════════════════════════════════════════════════════════════════════

export const BODIES = [
  {
    id: 'body_box',
    rarity: 1,
    svg: `<g>
      <rect x="54" y="82" width="92" height="98" rx="14" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="4"/>
      <rect x="50" y="88" width="16" height="24" rx="6" fill="var(--robot-accent)"/>
      <rect x="134" y="88" width="16" height="24" rx="6" fill="var(--robot-accent)"/>
      <rect x="62" y="108" width="76" height="56" rx="8" fill="var(--robot-accent)" class="robot-belly"/>
      <circle cx="68" cy="94" r="3" fill="var(--robot-accent)"/>
      <circle cx="132" cy="94" r="3" fill="var(--robot-accent)"/>
    </g>`,
  },

  {
    id: 'body_barrel',
    rarity: 1,
    svg: `<g>
      <ellipse cx="100" cy="130" rx="48" ry="52" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="4"/>
      <ellipse cx="100" cy="86" rx="34" ry="7" fill="var(--robot-accent)"/>
      <rect x="62" y="108" width="76" height="52" rx="8" fill="var(--robot-accent)" class="robot-belly"/>
      <circle cx="58" cy="130" r="4" fill="var(--robot-accent)"/>
      <circle cx="142" cy="130" r="4" fill="var(--robot-accent)"/>
    </g>`,
  },

  {
    id: 'body_hex',
    rarity: 2,
    svg: `<g>
      <path d="M 100 82 L 142 106 L 142 156 L 100 180 L 58 156 L 58 106 Z" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="4" stroke-linejoin="round"/>
      <rect x="64" y="106" width="72" height="50" rx="8" fill="var(--robot-accent)" class="robot-belly"/>
      <circle cx="100" cy="94" r="4" fill="var(--robot-accent)"/>
      <circle cx="68" cy="108" r="3" fill="var(--robot-accent)"/>
      <circle cx="132" cy="108" r="3" fill="var(--robot-accent)"/>
      <circle cx="100" cy="168" r="4" fill="var(--robot-accent)"/>
    </g>`,
  },

  {
    id: 'body_heart',
    rarity: 3,
    svg: `<g>
      <path d="M 100 102 C 100 90 88 78 74 78 C 54 78 46 94 46 110 C 46 148 66 176 100 180 C 134 176 154 148 154 110 C 154 94 146 78 126 78 C 112 78 100 90 100 102 Z" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="4" stroke-linejoin="round"/>
      <rect x="66" y="106" width="68" height="54" rx="10" fill="var(--robot-accent)" class="robot-belly"/>
      <circle cx="72" cy="92" r="3" fill="#FFF" opacity="0.6"/>
      <circle cx="128" cy="92" r="3" fill="#FFF" opacity="0.6"/>
      <circle cx="100" cy="92" r="4" fill="#FFD93D"/>
    </g>`,
  },
];

// ═══════════════════════════════════════════════════════════════════════════
//  ARMS — shoulder y≈95. Each entry draws BOTH arms. Rendered behind body,
//  so the innermost ~10px tucks under the torso edge.
// ═══════════════════════════════════════════════════════════════════════════

export const ARMS = [
  {
    id: 'arms_tube',
    rarity: 1,
    svg: `<g>
      <rect x="18" y="92" width="48" height="14" rx="7" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="3"/>
      <circle cx="18" cy="99" r="12" fill="var(--robot-accent)"/>
      <rect x="134" y="92" width="48" height="14" rx="7" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="3"/>
      <circle cx="182" cy="99" r="12" fill="var(--robot-accent)"/>
    </g>`,
  },

  {
    id: 'arms_claw',
    rarity: 1,
    svg: `<g>
      <rect x="24" y="92" width="42" height="14" rx="7" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="3"/>
      <circle cx="24" cy="99" r="8" fill="var(--robot-accent)"/>
      <path d="M 20 92 Q 8 86 6 98" stroke="var(--robot-accent)" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M 20 106 Q 8 112 6 100" stroke="var(--robot-accent)" stroke-width="6" fill="none" stroke-linecap="round"/>
      <rect x="134" y="92" width="42" height="14" rx="7" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="3"/>
      <circle cx="176" cy="99" r="8" fill="var(--robot-accent)"/>
      <path d="M 180 92 Q 192 86 194 98" stroke="var(--robot-accent)" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M 180 106 Q 192 112 194 100" stroke="var(--robot-accent)" stroke-width="6" fill="none" stroke-linecap="round"/>
    </g>`,
  },

  {
    id: 'arms_bendy',
    rarity: 2,
    svg: `<g>
      <circle cx="58" cy="98" r="8" fill="var(--robot-accent)"/>
      <circle cx="44" cy="108" r="8" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="3"/>
      <circle cx="32" cy="122" r="8" fill="var(--robot-accent)"/>
      <circle cx="24" cy="138" r="8" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="3"/>
      <circle cx="20" cy="154" r="11" fill="var(--robot-accent)"/>
      <circle cx="142" cy="98" r="8" fill="var(--robot-accent)"/>
      <circle cx="156" cy="108" r="8" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="3"/>
      <circle cx="168" cy="122" r="8" fill="var(--robot-accent)"/>
      <circle cx="176" cy="138" r="8" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="3"/>
      <circle cx="180" cy="154" r="11" fill="var(--robot-accent)"/>
    </g>`,
  },

  {
    id: 'arms_grabber',
    rarity: 3,
    svg: `<g>
      <rect x="30" y="86" width="38" height="16" rx="8" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="3"/>
      <circle cx="30" cy="94" r="9" fill="var(--robot-accent)"/>
      <path d="M 26 88 L 6 76 L 4 86 L 18 92 Z" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="3" stroke-linejoin="round"/>
      <path d="M 26 100 L 6 112 L 4 102 L 18 96 Z" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="10" cy="82" r="2" fill="var(--robot-accent)"/>
      <circle cx="10" cy="106" r="2" fill="var(--robot-accent)"/>
      <rect x="132" y="86" width="38" height="16" rx="8" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="3"/>
      <circle cx="170" cy="94" r="9" fill="var(--robot-accent)"/>
      <path d="M 174 88 L 194 76 L 196 86 L 182 92 Z" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="3" stroke-linejoin="round"/>
      <path d="M 174 100 L 194 112 L 196 102 L 182 96 Z" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="190" cy="82" r="2" fill="var(--robot-accent)"/>
      <circle cx="190" cy="106" r="2" fill="var(--robot-accent)"/>
    </g>`,
  },
];

// ═══════════════════════════════════════════════════════════════════════════
//  LEGS — hip y≈175, feet reach y≈250. Each entry draws BOTH legs.
// ═══════════════════════════════════════════════════════════════════════════

export const LEGS = [
  {
    id: 'legs_stomp',
    rarity: 1,
    svg: `<g>
      <rect x="70" y="172" width="18" height="60" rx="6" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="3"/>
      <rect x="58" y="228" width="36" height="22" rx="8" fill="var(--robot-accent)"/>
      <rect x="112" y="172" width="18" height="60" rx="6" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="3"/>
      <rect x="106" y="228" width="36" height="22" rx="8" fill="var(--robot-accent)"/>
    </g>`,
  },

  {
    id: 'legs_wheel',
    rarity: 1,
    svg: `<g>
      <rect x="69" y="172" width="14" height="34" rx="5" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="3"/>
      <circle cx="76" cy="224" r="24" fill="var(--robot-accent)"/>
      <circle cx="76" cy="224" r="15" fill="var(--robot-color)"/>
      <circle cx="76" cy="224" r="5" fill="var(--robot-accent)"/>
      <rect x="117" y="172" width="14" height="34" rx="5" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="3"/>
      <circle cx="124" cy="224" r="24" fill="var(--robot-accent)"/>
      <circle cx="124" cy="224" r="15" fill="var(--robot-color)"/>
      <circle cx="124" cy="224" r="5" fill="var(--robot-accent)"/>
    </g>`,
  },

  {
    id: 'legs_spring',
    rarity: 2,
    svg: `<g>
      <path d="M 79 174 L 70 184 L 88 192 L 70 200 L 88 208 L 70 216 L 88 224 L 79 232" stroke="var(--robot-accent)" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <ellipse cx="79" cy="240" rx="18" ry="10" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="3"/>
      <path d="M 121 174 L 112 184 L 130 192 L 112 200 L 130 208 L 112 216 L 130 224 L 121 232" stroke="var(--robot-accent)" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <ellipse cx="121" cy="240" rx="18" ry="10" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="3"/>
    </g>`,
  },

  {
    id: 'legs_rocket',
    rarity: 3,
    svg: `<g>
      <path d="M 68 186 L 58 202 L 68 202 Z" fill="var(--robot-accent)"/>
      <rect x="68" y="172" width="22" height="46" rx="6" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="3"/>
      <path d="M 70 216 L 88 216 L 92 228 L 66 228 Z" fill="var(--robot-accent)"/>
      <ellipse cx="79" cy="239" rx="11" ry="11" fill="#FF9F43"/>
      <ellipse cx="79" cy="237" rx="6" ry="7" fill="#FFD93D"/>
      <path d="M 132 186 L 142 202 L 132 202 Z" fill="var(--robot-accent)"/>
      <rect x="110" y="172" width="22" height="46" rx="6" fill="var(--robot-color)" stroke="var(--robot-accent)" stroke-width="3"/>
      <path d="M 112 216 L 130 216 L 134 228 L 108 228 Z" fill="var(--robot-accent)"/>
      <ellipse cx="121" cy="239" rx="11" ry="11" fill="#FF9F43"/>
      <ellipse cx="121" cy="237" rx="6" ry="7" fill="#FFD93D"/>
    </g>`,
  },
];

// ═══════════════════════════════════════════════════════════════════════════
//  INTERNAL HELPERS
// ═══════════════════════════════════════════════════════════════════════════

/** Category name → parts array. Kept private; use randomPart() externally. */
const CATEGORIES = {
  heads: HEADS,
  bodies: BODIES,
  arms: ARMS,
  legs: LEGS,
};

/**
 * Shift a 6-digit hex color ~20% toward black.
 * Used to derive --robot-accent from the primary color so every palette entry
 * automatically gets a matching darker trim — no hand-tuned pairs to maintain.
 */
function darken(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.floor(((n >> 16) & 0xff) * 0.78);
  const g = Math.floor(((n >> 8) & 0xff) * 0.78);
  const b = Math.floor((n & 0xff) * 0.78);
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
}

/** Pick a random element. Tiny enough that a shared RNG isn't worth the import. */
function sample(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// ═══════════════════════════════════════════════════════════════════════════
//  PUBLIC API
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Assemble a full robot from part ids.
 *
 * Z-order is arms → legs → body → head so limbs tuck *behind* the torso and
 * the head always sits on top. This is why arm/leg shapes are allowed to
 * extend a few px into the body's x-range — the overlap is hidden.
 *
 * @param {object}  cfg
 * @param {string}  cfg.head   id from HEADS
 * @param {string}  cfg.body   id from BODIES
 * @param {string}  cfg.arms   id from ARMS
 * @param {string}  cfg.legs   id from LEGS
 * @param {string}  cfg.color  6-digit hex (e.g. from COLORS)
 * @param {boolean} [cfg.broken=false]  adds .broken for CSS desaturate + sad eyes
 * @returns {string} complete <svg> markup ready for innerHTML
 */
export function buildRobotSVG({ head, body, arms, legs, color, broken = false }) {
  // Fall back to the first (rarity-1) part if an unknown id sneaks in —
  // better a slightly-wrong robot than a blank screen for a 4-year-old.
  const headPart = HEADS.find((p) => p.id === head) || HEADS[0];
  const bodyPart = BODIES.find((p) => p.id === body) || BODIES[0];
  const armsPart = ARMS.find((p) => p.id === arms) || ARMS[0];
  const legsPart = LEGS.find((p) => p.id === legs) || LEGS[0];

  const accent = darken(color);

  return `<svg viewBox="0 0 200 260" xmlns="http://www.w3.org/2000/svg" class="robot${broken ? ' broken' : ''}" style="--robot-color: ${color}; --robot-accent: ${accent}">
  ${armsPart.svg}
  ${legsPart.svg}
  ${bodyPart.svg}
  ${headPart.svg}
</svg>`;
}

/**
 * Roll a random rarity-1 robot for the workshop "fix me" screen.
 * Broken robots are always built from common parts so the player never sees
 * a rare part they haven't earned yet appear on a stranger.
 *
 * @returns {{head: string, body: string, arms: string, legs: string}}
 */
export function randomBrokenRobot() {
  const common = (arr) => sample(arr.filter((p) => p.rarity === 1)).id;
  return {
    head: common(HEADS),
    body: common(BODIES),
    arms: common(ARMS),
    legs: common(LEGS),
  };
}

/**
 * Roll a random part id from one category, capped at a rarity ceiling.
 * The reward loop raises maxRarity as the player's streak grows, so cooler
 * parts unlock naturally without a separate inventory system.
 *
 * @param {'heads'|'bodies'|'arms'|'legs'} categoryName
 * @param {1|2|3} maxRarity  inclusive ceiling
 * @returns {string} part id
 */
export function randomPart(categoryName, maxRarity) {
  const pool = CATEGORIES[categoryName].filter((p) => p.rarity <= maxRarity);
  return sample(pool).id;
}
