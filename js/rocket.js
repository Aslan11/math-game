/**
 * Rocket celebration — every 5 fixes.
 * Full-screen takeover, ~6s, four CSS-driven phases:
 *   walk (1s) → board (1s) → countdown (2s) → launch (2s)
 * Phases are class toggles on .space; animations.css does the motion.
 */

import { buildRobotSVG } from './robots.js';
import { sounds } from './audio.js';

let elSpace, elPilot, elCountdown, elStars;

export function initRocket() {
  elSpace     = document.querySelector('#screen-rocket .space');
  elPilot     = document.getElementById('rocket-pilot');
  elCountdown = document.getElementById('countdown');
  elStars     = document.querySelector('#screen-rocket .stars');

  // Scatter some stars once — randomized positions & twinkle delays.
  let html = '';
  for (let i = 0; i < 60; i++) {
    const x = Math.random() * 100;
    const y = Math.random() * 100;
    const delay = Math.random() * 2;
    html += `<div class="star" style="left:${x}%;top:${y}%;animation-delay:${delay}s"></div>`;
  }
  elStars.innerHTML = html;
}

export function playRocketSequence(myRobot, onDone) {
  // Reset state
  elSpace.className = 'space';
  elCountdown.textContent = '';
  elCountdown.classList.remove('tick');

  // Jonas's custom robot is the pilot
  elPilot.innerHTML = buildRobotSVG(myRobot);

  // Force reflow so the reset takes effect before phase classes apply
  void elSpace.offsetWidth;

  // --- Phase timeline ---
  // t=0:    walk to rocket
  elSpace.classList.add('phase-walk');

  // t=1s:   climb in, door closes
  setTimeout(() => {
    elSpace.classList.remove('phase-walk');
    elSpace.classList.add('phase-board');
    sounds.robotBeep();
  }, 1000);

  // t=2s:   countdown begins, rocket rumbles
  setTimeout(() => {
    elSpace.classList.remove('phase-board');
    elSpace.classList.add('phase-count');
    tickCountdown(3);
  }, 2000);

  setTimeout(() => tickCountdown(2), 2700);
  setTimeout(() => tickCountdown(1), 3400);

  // t=4.1s: BLAST OFF
  setTimeout(() => {
    elSpace.classList.remove('phase-count');
    elSpace.classList.add('phase-launch');
    sounds.rocketLaunch();
  }, 4100);

  // t=6.3s: done, hand back
  setTimeout(() => {
    elSpace.className = 'space';
    onDone();
  }, 6300);
}

function tickCountdown(n) {
  elCountdown.textContent = n;
  // Restart the tick animation
  elCountdown.classList.remove('tick');
  void elCountdown.offsetWidth;
  elCountdown.classList.add('tick');
  sounds.countdown(n);
}
