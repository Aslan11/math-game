/**
 * Handwriting input — Pencil strokes → digit(s) via tfjs + MNIST CNN.
 *
 * Public surface:
 *   ensureModelLoaded()   — idempotent lazy load of tfjs UMD + local model
 *   initHandwriting(opts) — wire canvas + clear/submit buttons
 *   setExpectedDigits(n)  — 1 or 2, tells recognize() whether to segment
 *
 * Multi-digit trick: the game already knows the answer, so we know how many
 * digits to expect. If 2, split strokes left/right by x-centroid and run the
 * CNN twice. The kid draws in one big box either way.
 */

const TFJS_URL = 'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js';
const MODEL_URL = './model/mnist/model.json';

// --- lazy-load state (module scope, persists across calls) ----------
let tfjsPromise = null;
let modelPromise = null;

// --- per-init state -------------------------------------------------
let strokes = [];          // Array<Array<{x,y}>>, canvas-local coords
let expectedDigits = 1;
let clearCanvasFn = null;  // exposed so workshop can clear on wrong answer / next problem

// ===================================================================
// Public: lazy loader
// ===================================================================

export function ensureModelLoaded() {
  if (!tfjsPromise) {
    tfjsPromise = new Promise((resolve, reject) => {
      if (window.tf) return resolve(window.tf);
      const s = document.createElement('script');
      s.src = TFJS_URL;
      s.onload = () => resolve(window.tf);
      s.onerror = () => reject(new Error('tfjs load failed'));
      document.head.appendChild(s);
    });
  }
  if (!modelPromise) {
    modelPromise = tfjsPromise.then(tf => tf.loadLayersModel(MODEL_URL));
  }
  return modelPromise;
}

// ===================================================================
// Public: wire the input surface
// ===================================================================

export function initHandwriting({ canvas, clearBtn, submitBtn, onSubmit, onLoading }) {
  const ctx = canvas.getContext('2d');
  canvas.style.touchAction = 'none';

  // Visible ink: thick marker-ish stroke.
  function resetInk() {
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#2c3e50';
  }

  function clear() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    resetInk();
    strokes = [];
  }
  clearCanvasFn = clear;
  clear();

  // --- stroke capture -----------------------------------------------
  // Convert client coords → canvas-local coords. The canvas element's
  // CSS size may differ from its backing-store size; scale accordingly.
  function localPoint(ev) {
    const r = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - r.left) * (canvas.width / r.width),
      y: (ev.clientY - r.top)  * (canvas.height / r.height),
    };
  }

  let currentStroke = null;

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    const p = localPoint(e);
    currentStroke = [p];
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    // Dot for tap-with-no-move — MNIST "1" can be a single stroke.
    ctx.lineTo(p.x + 0.01, p.y);
    ctx.stroke();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!currentStroke) return;
    const p = localPoint(e);
    currentStroke.push(p);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  });

  const endStroke = () => {
    if (currentStroke && currentStroke.length > 0) strokes.push(currentStroke);
    currentStroke = null;
  };
  canvas.addEventListener('pointerup', endStroke);
  canvas.addEventListener('pointercancel', endStroke);

  // --- buttons ------------------------------------------------------
  clearBtn.addEventListener('pointerup', clear);

  submitBtn.addEventListener('pointerup', async () => {
    if (strokes.length === 0) return;     // nothing drawn → no-op, not a wrong answer
    if (submitBtn.disabled) return;

    submitBtn.disabled = true;
    let model;
    if (!modelPromise) {
      // First-ever submit with no preload — show a spinner hint.
      onLoading?.(true);
      model = await ensureModelLoaded();
      onLoading?.(false);
    } else {
      model = await ensureModelLoaded();
    }

    const result = recognize(model, strokes, expectedDigits);
    submitBtn.disabled = false;
    onSubmit(result);
  });
}

export function setExpectedDigits(n) {
  expectedDigits = n;
}

export function clearHandwriting() {
  clearCanvasFn?.();
}

// ===================================================================
// Recognition
// ===================================================================

function recognize(model, strokes, digitCount) {
  if (digitCount === 1) {
    return classifyGroup(model, strokes);
  }

  // Two digits: partition strokes by x-centroid relative to overall midpoint.
  const allPoints = strokes.flat();
  const xs = allPoints.map(p => p.x);
  const midX = (Math.min(...xs) + Math.max(...xs)) / 2;

  const left = [], right = [];
  for (const stroke of strokes) {
    const cx = stroke.reduce((s, p) => s + p.x, 0) / stroke.length;
    (cx < midX ? left : right).push(stroke);
  }

  // If the kid only drew one digit where two were expected, one bucket is
  // empty. Classify what's there as a single digit — it'll be wrong, which
  // is the correct outcome (gentle shake, try again).
  if (left.length === 0 || right.length === 0) {
    return classifyGroup(model, strokes);
  }

  return classifyGroup(model, left) * 10 + classifyGroup(model, right);
}

function classifyGroup(model, strokes) {
  const tf = window.tf;
  const pixels = rasterize(strokes);
  return tf.tidy(() => {
    const input = tf.tensor4d(pixels, [1, 28, 28, 1]);
    return model.predict(input).argMax(1).dataSync()[0];
  });
}

// Render strokes into a 28×28 grayscale buffer, MNIST-style: white ink on
// black, centered, scaled to fit a 20×20 inner box with 4px margin.
function rasterize(strokes) {
  // Tight bounding box.
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const stroke of strokes) {
    for (const p of stroke) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
  }
  const w = maxX - minX || 1;   // avoid div-by-zero on a single dot
  const h = maxY - minY || 1;

  // Fit into 20×20, preserve aspect ratio.
  const scale = 20 / Math.max(w, h);
  const offX = (28 - w * scale) / 2;
  const offY = (28 - h * scale) / 2;

  const cv = document.createElement('canvas');
  cv.width = 28;
  cv.height = 28;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 28, 28);
  ctx.strokeStyle = '#fff';
  // MNIST digits are ~2-3px thick at 28×28. Clamp so a huge scrawl doesn't
  // turn into a hairline and a tiny one doesn't become a blob.
  ctx.lineWidth = Math.max(1.5, Math.min(2.5, 14 * scale));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const stroke of strokes) {
    ctx.beginPath();
    for (let i = 0; i < stroke.length; i++) {
      const x = (stroke[i].x - minX) * scale + offX;
      const y = (stroke[i].y - minY) * scale + offY;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    // Single-point stroke → draw a dot.
    if (stroke.length === 1) {
      const x = (stroke[0].x - minX) * scale + offX;
      ctx.lineTo(x + 0.01, (stroke[0].y - minY) * scale + offY);
    }
    ctx.stroke();
  }

  // Extract one channel, normalize to [0,1].
  const img = ctx.getImageData(0, 0, 28, 28).data;
  const out = new Float32Array(784);
  for (let i = 0; i < 784; i++) out[i] = img[i * 4] / 255;
  return out;
}
