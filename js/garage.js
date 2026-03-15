/**
 * Garage screen — build your robot.
 * Tap an owned part → swaps on preview instantly. Tap color → cycles palette.
 * Locked parts show as ? silhouettes. No text anywhere.
 */

import { HEADS, BODIES, ARMS, LEGS, COLORS, buildRobotSVG } from './robots.js';
import { sounds } from './audio.js';

// Map storage keys ↔ part arrays ↔ myRobot field names
const CATEGORIES = [
  { key: 'heads',  list: HEADS,  field: 'head' },
  { key: 'bodies', list: BODIES, field: 'body' },
  { key: 'arms',   list: ARMS,   field: 'arms' },
  { key: 'legs',   list: LEGS,   field: 'legs' },
];

let gameState = null;
let callbacks = {};
let elPreview = null;

export function initGarage(state, cb) {
  gameState = state;
  callbacks = cb;
  elPreview = document.getElementById('garage-robot');

  // Color cycler
  document.getElementById('btn-color').addEventListener('pointerup', () => {
    const i = COLORS.indexOf(gameState.myRobot.color);
    gameState.myRobot.color = COLORS[(i + 1) % COLORS.length];
    sounds.gearClick();
    renderPreview();
    callbacks.save();
  });
}

// Called every time the garage opens — inventory may have changed.
export function refreshGarage() {
  for (const cat of CATEGORIES) {
    const container = document.getElementById(`slots-${cat.key}`);
    container.innerHTML = '';

    for (const part of cat.list) {
      const owned = gameState.partsOwned[cat.key].includes(part.id);
      const selected = gameState.myRobot[cat.field] === part.id;

      const slot = document.createElement('button');
      slot.className = 'part-slot';
      if (selected) slot.classList.add('selected');
      if (!owned)   slot.classList.add('locked');

      // Thumbnail: the part's SVG fragment wrapped in a mini viewBox.
      // Locked parts still get the SVG (CSS hides it + shows '?').
      slot.innerHTML = `<svg viewBox="0 0 200 260"
        style="--robot-color:#95a5a6; --robot-accent:#7f8c8d">
        ${part.svg}
      </svg>`;

      if (owned) {
        slot.addEventListener('pointerup', () => {
          gameState.myRobot[cat.field] = part.id;
          sounds.gearClick();
          // Update selection ring in this row
          [...container.children].forEach(s => s.classList.remove('selected'));
          slot.classList.add('selected');
          renderPreview();
          callbacks.save();
        });
      }

      container.appendChild(slot);
    }
  }

  renderPreview();
}

function renderPreview() {
  elPreview.innerHTML = buildRobotSVG(gameState.myRobot);
}
