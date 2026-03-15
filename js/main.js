/**
 * Entry point. Wires up screens, owns global game state, routes between screens.
 * All other modules are pure-ish; this one touches the DOM at the top level.
 */

import * as storage from './storage.js';
import * as audio from './audio.js';
import { buildRobotSVG, COLORS } from './robots.js';
import { initWorkshop, startNewProblem } from './workshop.js';
import { initGarage, refreshGarage } from './garage.js';
import { initRocket, playRocketSequence } from './rocket.js';
import { ensureModelLoaded } from './handwriting.js';

// -------------------------------------------------------------------
// Global state — loaded from localStorage, mutated by screens, saved
// on every meaningful change.
// -------------------------------------------------------------------
const state = storage.load();

// If handwriting was the stored mode, warm the model during the start-screen
// wait so the first problem isn't blocked on a CDN fetch. Fire-and-forget.
if (state.answerMode === 'handwrite') ensureModelLoaded();

// Screen router: just flip the body attribute, CSS does the rest.
function goTo(screen) {
  document.body.dataset.screen = screen;
}

// -------------------------------------------------------------------
// Start screen — the iOS audio unlock gate.
// Jonas taps the big play button → AudioContext resumes → workshop.
// -------------------------------------------------------------------
function initStart() {
  // Show Jonas's saved robot (or the default starter) on the start screen
  document.getElementById('start-robot').innerHTML = buildRobotSVG(state.myRobot);

  document.getElementById('btn-start').addEventListener('pointerup', () => {
    audio.init();              // MUST happen inside a user gesture on iOS
    audio.sounds.robotBeep();
    goTo('workshop');
    startNewProblem();
  }, { once: true });
}

// -------------------------------------------------------------------
// Reward overlay — shown after each correct answer, auto-dismisses.
// If this fix hit a multiple of 5, chain into the rocket instead of
// returning straight to workshop.
// -------------------------------------------------------------------
function showReward(partSVG, thenRocket) {
  document.getElementById('reward-part').innerHTML = partSVG;
  goTo('reward');

  setTimeout(() => {
    if (thenRocket) {
      goTo('rocket');
      playRocketSequence(state.myRobot, () => {
        state.robotsFixedThisRun = 0;
        storage.save(state);
        goTo('workshop');
        startNewProblem();
      });
    } else {
      goTo('workshop');
      startNewProblem();
    }
  }, 2200);
}

// -------------------------------------------------------------------
// Boot
// -------------------------------------------------------------------
initStart();

initWorkshop(state, {
  onFixedCountChange: (n) => {
    document.getElementById('fixed-count').textContent = n;
  },
  onReward: showReward,
  save: () => storage.save(state),
});

initGarage(state, {
  save: () => storage.save(state),
});

initRocket();

// Garage nav — short tap opens garage; 2s long-press (parent-only) offers reset.
{
  const garageBtn = document.getElementById('btn-garage');
  let holdTimer = null;
  let heldLongEnough = false;

  garageBtn.addEventListener('pointerdown', () => {
    heldLongEnough = false;
    holdTimer = setTimeout(() => {
      heldLongEnough = true;
      navigator.vibrate?.(50);   // haptic hint (no-op on iPad, free elsewhere)
      if (confirm('Reset all progress? Jonas goes back to level 1 and loses all earned parts.')) {
        storage.reset();
        location.reload();       // fresh state loads via storage.load() on boot
      }
    }, 2000);
  });

  garageBtn.addEventListener('pointerup', () => {
    clearTimeout(holdTimer);
    if (heldLongEnough) return;   // the hold already handled it
    audio.sounds.robotBeep();
    refreshGarage();
    goTo('garage');
  });

  garageBtn.addEventListener('pointercancel', () => clearTimeout(holdTimer));
}
document.getElementById('btn-back').addEventListener('pointerup', () => {
  audio.sounds.robotBeep();
  // Update start-screen robot too, so next session shows the new build
  document.getElementById('start-robot').innerHTML = buildRobotSVG(state.myRobot);
  goTo('workshop');
});

// Initial counter
document.getElementById('fixed-count').textContent = state.robotsFixedTotal;

// Prevent iOS Safari rubber-banding / pinch on the page itself
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('touchmove', e => {
  // Allow only if it's a gear being dragged (handled via pointer events)
  if (!e.target.closest('.gear, #hw-canvas')) e.preventDefault();
}, { passive: false });
