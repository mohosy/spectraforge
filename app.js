const baseHzEl = document.getElementById("baseHz");
const harmonicsEl = document.getElementById("harmonics");
const motionEl = document.getElementById("motion");
const modeEl = document.getElementById("mode");
const randomizeBtn = document.getElementById("randomize");
const freezeBtn = document.getElementById("freeze");
const statusEl = document.getElementById("status");
const metricsEl = document.getElementById("metrics");
const gridEl = document.getElementById("grid");
const canvas = document.getElementById("spectrum");
const ctx = canvas.getContext("2d");

const STEPS = 16;
const MAX_HARMONICS = 20;
const BINS = 220;

let grid = [];
let running = true;
let frame = 0;

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function makeGrid() {
  grid = Array.from({ length: MAX_HARMONICS }, (_, row) =>
    Array.from({ length: STEPS }, () => {
      const bias = 1 - row / MAX_HARMONICS;
      return Math.random() < 0.2 + bias * 0.3;
    })
  );
}

function renderGrid() {
  gridEl.innerHTML = "";
  for (let row = 0; row < MAX_HARMONICS; row += 1) {
    for (let col = 0; col < STEPS; col += 1) {
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = `cell${grid[row][col] ? " on" : ""}`;
      cell.title = `H${row + 1} S${col + 1}`;
      cell.addEventListener("click", () => {
        grid[row][col] = !grid[row][col];
        cell.classList.toggle("on", grid[row][col]);
      });
      gridEl.appendChild(cell);
    }
  }
}

function modeParams(mode) {
  if (mode === "percussive") return { sharp: 0.22, jitter: 0.35, decay: 1.8 };
  if (mode === "aggressive") return { sharp: 0.3, jitter: 0.48, decay: 1.35 };
  return { sharp: 0.12, jitter: 0.18, decay: 2.4 };
}

function synthSpectrum() {
  const base = Number(baseHzEl.value);
  const harmonicCount = Number(harmonicsEl.value);
  const motion = Number(motionEl.value) / 100;
  const mode = modeParams(modeEl.value);
  const currentStep = Math.floor(frame / 5) % STEPS;

  const bins = new Array(BINS).fill(0);
  const nyquist = 22050;

  for (let h = 1; h <= harmonicCount; h += 1) {
    const active = grid[h - 1][currentStep] ? 1 : 0.35;
    const centerHz = base * h * (1 + Math.sin(frame * 0.01 * motion + h) * mode.jitter * 0.03);
    const centerBin = (centerHz / nyquist) * BINS;
    const width = Math.max(1.5, 6 * (1 + h / harmonicCount) * (1 - mode.sharp + 0.1));
    const amplitude = active * Math.exp(-h / mode.decay);

    for (let i = 0; i < BINS; i += 1) {
      const d = (i - centerBin) / width;
      bins[i] += amplitude * Math.exp(-d * d);
    }
  }

  const noiseScale = 0.02 + motion * 0.05;
  for (let i = 0; i < BINS; i += 1) {
    bins[i] = Math.max(0, bins[i] + (Math.random() - 0.5) * noiseScale);
  }

  return { bins, step: currentStep };
}

function drawSpectrum(bins, step) {
  ctx.fillStyle = "rgba(5, 11, 21, 0.24)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const w = canvas.width / BINS;
  let max = 0;
  for (const value of bins) max = Math.max(max, value);
  max = Math.max(max, 0.001);

  for (let i = 0; i < BINS; i += 1) {
    const v = bins[i] / max;
    const h = v * (canvas.height - 40);
    const x = i * w;
    const y = canvas.height - h;

    const hue = 190 + v * 120;
    ctx.fillStyle = `hsla(${hue}, 92%, ${58 + v * 20}%, 0.9)`;
    ctx.fillRect(x, y, Math.ceil(w + 1), h);
  }

  const stepX = (step / STEPS) * canvas.width;
  ctx.fillStyle = "rgba(255, 240, 170, 0.18)";
  ctx.fillRect(stepX, 0, canvas.width / STEPS, canvas.height);
}

function metricsFromBins(bins) {
  let energy = 0;
  let weighted = 0;
  for (let i = 0; i < bins.length; i += 1) {
    energy += bins[i];
    weighted += bins[i] * i;
  }
  const centroid = energy > 0 ? weighted / energy : 0;

  let variance = 0;
  for (let i = 0; i < bins.length; i += 1) {
    variance += bins[i] * (i - centroid) ** 2;
  }
  variance = energy > 0 ? variance / energy : 0;

  const rms = Math.sqrt(bins.reduce((acc, x) => acc + x * x, 0) / bins.length);
  return {
    centroidHz: (centroid / BINS) * 22050,
    bandwidthHz: Math.sqrt(variance) / BINS * 22050,
    rms,
    energy,
  };
}

function renderMetrics(m) {
  metricsEl.innerHTML = [
    `Centroid: ${m.centroidHz.toFixed(0)} Hz`,
    `Bandwidth: ${m.bandwidthHz.toFixed(0)} Hz`,
    `RMS: ${m.rms.toFixed(3)}`,
    `Energy: ${m.energy.toFixed(2)}`,
    `Active Harmonics: ${Number(harmonicsEl.value)}`,
  ]
    .map((line) => `<span class="pill">${line}</span>`)
    .join("");
}

function tick() {
  requestAnimationFrame(tick);
  if (!running) return;

  frame += 1;
  const spectrum = synthSpectrum();
  drawSpectrum(spectrum.bins, spectrum.step);
  renderMetrics(metricsFromBins(spectrum.bins));
}

randomizeBtn.addEventListener("click", () => {
  makeGrid();
  renderGrid();
  statusEl.textContent = "Grid Randomized";
});

freezeBtn.addEventListener("click", () => {
  running = !running;
  freezeBtn.textContent = running ? "Freeze" : "Resume";
  statusEl.textContent = running ? "Running" : "Frozen";
});

[baseHzEl, harmonicsEl, motionEl, modeEl].forEach((el) => {
  el.addEventListener("input", () => {
    statusEl.textContent = `Mode: ${modeEl.value}`;
  });
});

makeGrid();
renderGrid();
ctx.fillStyle = "#050d1a";
ctx.fillRect(0, 0, canvas.width, canvas.height);
tick();
