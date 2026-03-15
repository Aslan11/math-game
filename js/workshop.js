/**
 * Workshop screen — the core game loop.
 *
 * Flow:
 *   startNewProblem()  → render broken robot + gears + answer buttons
 *   Jonas drags gears into belly (optional, the "combining" learning moment)
 *   Jonas taps an answer button
 *     correct → robot-fixed animation → award part → onReward callback
 *     wrong   → gentle shake, dim that button, try again (no penalty)
 */

import { generateProblem, recordResult, maxRarityForLevel } from './difficulty.js';
import { randomBrokenRobot, buildRobotSVG, randomPart, HEADS, BODIES, ARMS, LEGS } from './robots.js';
import { sounds } from './audio.js';
import { addPart } from './storage.js';
import { initHandwriting, setExpectedDigits, clearHandwriting, ensureModelLoaded } from './handwriting.js';

// Gear SVG used for both draggable gears and the mini ones that land in belly.
const GEAR_SVG = `<svg viewBox="0 0 40 40">
  <g class="gear-svg-fill">
    <circle cx="20" cy="20" r="12"/>
    <rect x="17" y="2"  width="6" height="8" rx="2"/>
    <rect x="17" y="30" width="6" height="8" rx="2"/>
    <rect x="2"  y="17" width="8" height="6" rx="2"/>
    <rect x="30" y="17" width="8" height="6" rx="2"/>
    <rect x="17" y="2"  width="6" height="8" rx="2" transform="rotate(45 20 20)"/>
    <rect x="17" y="30" width="6" height="8" rx="2" transform="rotate(45 20 20)"/>
    <rect x="2"  y="17" width="8" height="6" rx="2" transform="rotate(45 20 20)"/>
    <rect x="30" y="17" width="8" height="6" rx="2" transform="rotate(45 20 20)"/>
  </g>
  <circle cx="20" cy="20" r="5" class="gear-svg-stroke"/>
</svg>`;

// Part categories keyed to storage.partsOwned shape → actual arrays.
const PART_CATEGORIES = [
  { key: 'heads',  list: HEADS  },
  { key: 'bodies', list: BODIES },
  { key: 'arms',   list: ARMS   },
  { key: 'legs',   list: LEGS   },
];

// --- module-scope DOM handles & state, populated by initWorkshop ---
let el = {};
let gameState = null;
let callbacks = {};
let currentProblem = null;
let locked = false;   // true during fix animation → ignore taps

// ===================================================================
// Public API
// ===================================================================

export function initWorkshop(state, cb) {
  gameState = state;
  callbacks = cb;

  el = {
    screen:    document.getElementById('screen-workshop'),
    robot:     document.getElementById('workshop-robot'),
    belly:     document.getElementById('belly-gears'),
    stage:     document.querySelector('.robot-stage'),
    gearsA:    document.getElementById('gears-a'),
    gearsB:    document.getElementById('gears-b'),
    numA:      document.getElementById('num-a'),
    numB:      document.getElementById('num-b'),
    operator:  document.getElementById('operator'),
    answers:   [...document.querySelectorAll('.btn-answer')],
    hwCanvas:  document.getElementById('hw-canvas'),
    hwClear:   document.getElementById('hw-clear'),
    hwSubmit:  document.getElementById('hw-submit'),
    modeToggle: document.getElementById('btn-mode-toggle'),
  };

  // Wire answer buttons once — their labels change per-problem.
  el.answers.forEach(btn => {
    btn.addEventListener('pointerup', () => onAnswerTap(btn));
  });

  // Wire handwriting surface.
  initHandwriting({
    canvas: el.hwCanvas,
    clearBtn: el.hwClear,
    submitBtn: el.hwSubmit,
    onSubmit: (value) => {
      if (value === null) return;
      submitAnswer(value);
      // Wrong answer in handwrite mode: clear the canvas so Jonas can retry.
      // (Correct → locked, next problem clears it anyway.)
      if (value !== currentProblem.answer) clearHandwriting();
    },
    onLoading: (loading) => {
      el.hwSubmit.classList.toggle('loading', loading);
    },
  });

  // Mode toggle.
  el.modeToggle.addEventListener('pointerup', toggleAnswerMode);
  applyAnswerMode(gameState.answerMode);
}

function applyAnswerMode(mode) {
  el.screen.classList.toggle('mode-handwrite', mode === 'handwrite');
  el.modeToggle.dataset.mode = mode;
  if (mode === 'handwrite') ensureModelLoaded();   // warm up on switch
}

function toggleAnswerMode() {
  gameState.answerMode = gameState.answerMode === 'handwrite' ? 'multiselect' : 'handwrite';
  applyAnswerMode(gameState.answerMode);
  callbacks.save();
}

export function startNewProblem() {
  locked = false;

  currentProblem = generateProblem(gameState.level, gameState.lastProblem);
  gameState.lastProblem = { a: currentProblem.a, b: currentProblem.b, op: currentProblem.op };

  renderRobot();
  renderProblem();
  renderAnswers();

  setExpectedDigits(currentProblem.answer >= 10 ? 2 : 1);
  clearHandwriting();
}

// ===================================================================
// Rendering
// ===================================================================

function renderRobot() {
  const parts = randomBrokenRobot();
  // Give it *some* color so the fix animation has something to flood to —
  // the .broken class greys it out via CSS filter.
  el.robot.innerHTML = buildRobotSVG({ ...parts, color: randomBrightColor(), broken: true });
  el.robot.classList.remove('fixed', 'wrong');
  el.belly.innerHTML = '';
}

function renderProblem() {
  const { a, b, op, showDots } = currentProblem;

  el.numA.textContent = a;
  el.numB.textContent = b;
  el.operator.textContent = op === '-' ? '−' : '+';   // U+2212 minus, reads better than hyphen
  el.gearsA.innerHTML = '';
  el.gearsB.innerHTML = '';

  if (op === '-') {
    // Subtraction: robot is overloaded. Belly starts with `a` gears already
    // stuck inside — tap them to pop them out, count what's left.
    // No draggable groups in the problem row; numbers speak for themselves.
    el.stage.classList.add('mode-sub');
    for (let i = 0; i < a; i++) el.belly.appendChild(makePoppableGear());
    return;
  }

  // Addition: robot is empty. Drag gears from both groups into belly, count the pile.
  el.stage.classList.remove('mode-sub');
  for (let i = 0; i < a; i++) el.gearsA.appendChild(makeGear());
  for (let i = 0; i < b; i++) el.gearsB.appendChild(makeGear());

  // If showDots is false (level 5+), shrink gears to be less of a crutch
  // but still draggable.
  const scale = showDots ? '50px' : '35px';
  [...el.gearsA.children, ...el.gearsB.children].forEach(g => {
    g.style.width = scale;
    g.style.height = scale;
  });
}

function renderAnswers() {
  const { choices, answer } = currentProblem;
  el.answers.forEach((btn, i) => {
    btn.textContent = choices[i];
    btn.classList.remove('disabled', 'correct');
    btn.dataset.value = choices[i];
    btn.dataset.correct = choices[i] === answer ? '1' : '0';
  });
}

// ===================================================================
// Gear drag — the Pencil interaction
// ===================================================================

function makeGear() {
  const gear = document.createElement('div');
  gear.className = 'gear';
  gear.innerHTML = GEAR_SVG;

  gear.addEventListener('pointerdown', onGearDown);
  return gear;
}

// Subtraction-mode belly gear: tap to eject. "Take away" made physical.
function makePoppableGear() {
  const gear = document.createElement('div');
  gear.className = 'gear-mini poppable';
  gear.innerHTML = GEAR_SVG;

  gear.addEventListener('pointerup', () => {
    if (locked || gear.classList.contains('popped')) return;
    gear.classList.add('popped');
    // Random escape angle — makes each pop feel a little different.
    gear.style.setProperty('--pop-x', (Math.random() * 160 - 80) + 'px');
    gear.style.setProperty('--pop-y', (Math.random() * -60 - 80) + 'px');
    sounds.gearClick();
  });
  return gear;
}

function onGearDown(e) {
  if (locked) return;
  const gear = e.currentTarget;
  if (gear.classList.contains('dropped')) return;

  e.preventDefault();
  gear.setPointerCapture(e.pointerId);
  gear.classList.add('dragging');

  // Center the gear under the pointer (it's now position:fixed via CSS)
  const move = (ev) => {
    gear.style.left = (ev.clientX - 26) + 'px';  // 26 ≈ half of scaled-up gear
    gear.style.top  = (ev.clientY - 26) + 'px';

    // Visual feedback when hovering the drop zone
    el.stage.classList.toggle('drag-over', isOverBelly(ev.clientX, ev.clientY));
  };
  move(e);

  const up = (ev) => {
    gear.removeEventListener('pointermove', move);
    gear.removeEventListener('pointerup', up);
    gear.removeEventListener('pointercancel', up);
    gear.classList.remove('dragging');
    el.stage.classList.remove('drag-over');

    if (isOverBelly(ev.clientX, ev.clientY)) {
      dropGearIntoBelly(gear);
    } else {
      // Snap back: clear fixed-position inline styles
      gear.style.left = '';
      gear.style.top = '';
    }
  };

  gear.addEventListener('pointermove', move);
  gear.addEventListener('pointerup', up);
  gear.addEventListener('pointercancel', up);
}

function isOverBelly(x, y) {
  // Use the workshop-robot container as the drop target — more forgiving
  // than the tiny belly rect for a 4yo's motor skills.
  const r = el.robot.getBoundingClientRect();
  // Belly zone ≈ middle 60% horizontally, middle-ish vertically of the robot
  return x > r.left + r.width * 0.2 &&
         x < r.right - r.width * 0.2 &&
         y > r.top + r.height * 0.35 &&
         y < r.bottom - r.height * 0.2;
}

function dropGearIntoBelly(gear) {
  gear.classList.add('dropped');  // fades out in the problem row
  gear.style.left = '';
  gear.style.top = '';

  // Spawn a mini gear in the belly — this is the "combining" visual.
  const mini = document.createElement('div');
  mini.className = 'gear-mini';
  mini.innerHTML = GEAR_SVG;
  el.belly.appendChild(mini);

  sounds.gearClick();
}

// ===================================================================
// Answer handling
// ===================================================================

// Shared sink — both button taps and handwriting submit land here.
function submitAnswer(value) {
  if (locked) return;
  if (value === currentProblem.answer) {
    locked = true;
    sounds.correct();
    onCorrect();
  } else {
    sounds.wrong();
    onWrong();
  }
}

function onAnswerTap(btn) {
  if (locked || btn.classList.contains('disabled')) return;

  const value = Number(btn.dataset.value);
  // Button-specific visual feedback (handwriting has its own).
  if (value === currentProblem.answer) {
    btn.classList.add('correct');
  } else {
    btn.classList.add('disabled');
  }
  submitAnswer(value);
}

function onWrong() {
  // Gentle head shake, then nothing — try again, no penalty visible to Jonas.
  el.robot.classList.add('wrong');
  setTimeout(() => el.robot.classList.remove('wrong'), 500);

  // Record for adaptive difficulty (invisible to player).
  const next = recordResult(gameState, false);
  gameState.level = next.level;
  gameState.correctStreak = next.correctStreak;
  gameState.wrongStreak = next.wrongStreak;
  callbacks.save();
}

function onCorrect() {
  // 1. Adaptive difficulty bookkeeping
  const next = recordResult(gameState, true);
  gameState.level = next.level;
  gameState.correctStreak = next.correctStreak;
  gameState.wrongStreak = next.wrongStreak;

  // 2. Fix counter
  gameState.robotsFixedTotal++;
  gameState.robotsFixedThisRun++;
  callbacks.onFixedCountChange(gameState.robotsFixedTotal);

  // 3. Robot comes alive! (1.5s CSS animation)
  el.robot.classList.add('fixed');
  setTimeout(() => sounds.robotBeep(), 600);  // robot says "thanks"

  // 4. Award a part, weighted by current level's rarity cap
  const rarity = maxRarityForLevel(gameState.level);
  const cat = PART_CATEGORIES[Math.floor(Math.random() * 4)];
  const partId = randomPart(cat.key, rarity);
  addPart(gameState, cat.key, partId);

  callbacks.save();

  // 5. After fix animation, hand off to reward overlay.
  //    Reward screen needs a standalone SVG of just the earned part.
  setTimeout(() => {
    sounds.partEarned();
    const partSVG = renderPartPreview(cat.list, partId);
    const rocketTime = gameState.robotsFixedThisRun >= 5;
    callbacks.onReward(partSVG, rocketTime);
  }, 1600);
}

// ===================================================================
// Helpers
// ===================================================================

function renderPartPreview(list, partId) {
  // Wrap the part's <g> fragment in a standalone SVG so it can be shown
  // on the reward screen. Use a cheerful color.
  const part = list.find(p => p.id === partId);
  return `<svg viewBox="0 0 200 260" xmlns="http://www.w3.org/2000/svg"
    style="--robot-color:#f39c12; --robot-accent:#d68910">
    ${part.svg}
  </svg>`;
}

function randomBrightColor() {
  const palette = ['#e74c3c', '#f39c12', '#2ecc71', '#4a90e2', '#9b59b6', '#1abc9c'];
  return palette[Math.floor(Math.random() * palette.length)];
}
