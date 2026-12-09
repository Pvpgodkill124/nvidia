const historyEl = document.getElementById('history');
const resultEl = document.getElementById('result');
const keysEl = document.getElementById('keys');
const operatorButtons = document.querySelectorAll('[data-operator]');
const soundToggleBtn = document.getElementById('sound-toggle');
const modeToggleBtn = document.getElementById('mode-toggle');
const paletteButtons = document.querySelectorAll('[data-palette-btn]');
const themeColorMeta = document.getElementById('theme-color-meta');

const STORAGE_KEYS = {
  sound: 'calc_sound_enabled',
  palette: 'calc_md_palette',
  mode: 'calc_md_mode'
};

const state = {
  current: '0',
  previous: null,
  operator: null,
  waitingForNext: false,
  lastOperator: null,
  lastOperand: null,
  hasError: false,
  soundEnabled: localStorage.getItem(STORAGE_KEYS.sound) !== 'false'
};

const operatorSymbols = {
  '+': '+',
  '-': '−',
  '*': '×',
  '/': '÷'
};

const digitPitchOffsets = {
  '0': 0,
  '1': 2,
  '2': 4,
  '3': 5,
  '4': 7,
  '5': 9,
  '6': 11,
  '7': 12,
  '8': 14,
  '9': 16
};

let audioCtx = null;

function getAudioContext() {
  if (!state.soundEnabled) return null;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone({ freq = 520, endFreq = null, duration = 0.055, type = 'sine', gain = 0.08, delay = 0 }) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  }

  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(gain, now + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.01);
}

function playSound(kind, detail = '') {
  if (!state.soundEnabled) return;

  switch (kind) {
    case 'digit': {
      const semitones = digitPitchOffsets[detail] ?? 4;
      const freq = 440 * Math.pow(2, semitones / 12);
      playTone({ freq, endFreq: freq * 0.92, duration: 0.048, type: 'sine', gain: 0.075 });
      break;
    }
    case 'decimal':
      playTone({ freq: 620, endFreq: 560, duration: 0.045, type: 'triangle', gain: 0.065 });
      break;
    case 'operator':
      playTone({ freq: 660, endFreq: 740, duration: 0.065, type: 'triangle', gain: 0.07 });
      break;
    case 'clear':
      playTone({ freq: 420, endFreq: 240, duration: 0.09, type: 'sine', gain: 0.08 });
      break;
    case 'backspace':
      playTone({ freq: 480, endFreq: 320, duration: 0.05, type: 'sine', gain: 0.07 });
      break;
    case 'fn':
      playTone({ freq: 540, endFreq: 500, duration: 0.05, type: 'triangle', gain: 0.06 });
      break;
    case 'equals':
      playTone({ freq: 523.25, duration: 0.07, type: 'sine', gain: 0.075, delay: 0 });
      playTone({ freq: 783.99, duration: 0.11, type: 'sine', gain: 0.08, delay: 0.055 });
      break;
    case 'error':
      playTone({ freq: 220, endFreq: 165, duration: 0.12, type: 'sawtooth', gain: 0.05, delay: 0 });
      playTone({ freq: 180, endFreq: 140, duration: 0.14, type: 'sawtooth', gain: 0.05, delay: 0.11 });
      break;
    case 'ui':
      playTone({ freq: 700, endFreq: 780, duration: 0.04, type: 'sine', gain: 0.05 });
      break;
  }
}

function syncSoundButton() {
  soundToggleBtn.setAttribute('aria-pressed', String(state.soundEnabled));
  soundToggleBtn.setAttribute(
    'aria-label',
    state.soundEnabled ? 'Mute sound effects' : 'Enable sound effects'
  );
}

function applyTheme(palette, mode) {
  const root = document.documentElement;
  root.dataset.palette = palette;
  root.dataset.mode = mode;

  paletteButtons.forEach((btn) => {
    const isActive = btn.dataset.paletteBtn === palette;
    btn.classList.toggle('active', isActive);
    btn.setAttribute('aria-pressed', String(isActive));
  });

  const isLight = mode === 'light';
  modeToggleBtn.setAttribute('aria-pressed', String(isLight));
  modeToggleBtn.setAttribute(
    'aria-label',
    isLight ? 'Switch to dark mode' : 'Switch to light mode'
  );

  if (themeColorMeta) {
    const surfaceColor = getComputedStyle(root).getPropertyValue('--md-sys-color-surface').trim();
    if (surfaceColor) themeColorMeta.setAttribute('content', surfaceColor);
  }
}

function initTheme() {
  const savedPalette = localStorage.getItem(STORAGE_KEYS.palette) || 'emerald';
  const prefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
  const savedMode = localStorage.getItem(STORAGE_KEYS.mode) || (prefersLight ? 'light' : 'dark');
  applyTheme(savedPalette, savedMode);
}

function spawnRipple(btn, clientX, clientY) {
  const rect = btn.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height);
  const ripple = document.createElement('span');
  ripple.className = 'ripple';
  ripple.style.width = `${size}px`;
  ripple.style.height = `${size}px`;

  const x = clientX !== undefined ? clientX - rect.left - size / 2 : (rect.width - size) / 2;
  const y = clientY !== undefined ? clientY - rect.top - size / 2 : (rect.height - size) / 2;
  ripple.style.left = `${x}px`;
  ripple.style.top = `${y}px`;

  btn.appendChild(ripple);
  ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
}

function triggerKeyVisual(btn) {
  if (!btn) return;
  btn.classList.add('pressed');
  spawnRipple(btn);
  setTimeout(() => btn.classList.remove('pressed'), 130);
}

function formatNumber(num) {
  if (!Number.isFinite(num)) return 'Error';
  const rounded = Math.round(num * 1e12) / 1e12;
  const str = String(rounded);
  return str === '-0' ? '0' : str;
}

function compute(a, op, b) {
  switch (op) {
    case '+': return a + b;
    case '-': return a - b;
    case '*': return a * b;
    case '/': return b === 0 ? NaN : a / b;
    default: return b;
  }
}

function updateDisplay() {
  resultEl.textContent = state.current;
  resultEl.classList.toggle('error', state.hasError);

  if (state.previous !== null && state.operator) {
    historyEl.textContent = `${state.previous} ${operatorSymbols[state.operator]}`;
  } else if (state.hasError) {
    historyEl.textContent = 'Cannot divide by zero';
  } else {
    historyEl.textContent = '';
  }

  operatorButtons.forEach((btn) => {
    const isActive = state.waitingForNext && btn.dataset.operator === state.operator;
    btn.classList.toggle('active', isActive);
  });
}

function clearAll() {
  state.current = '0';
  state.previous = null;
  state.operator = null;
  state.waitingForNext = false;
  state.lastOperator = null;
  state.lastOperand = null;
  state.hasError = false;
  updateDisplay();
}

function inputDigit(digit) {
  if (state.hasError) clearAll();
  if (state.waitingForNext) {
    state.current = digit;
    state.waitingForNext = false;
  } else {
    state.current = state.current === '0' ? digit : state.current + digit;
  }
  updateDisplay();
  playSound('digit', digit);
}

function inputDecimal() {
  if (state.hasError) clearAll();
  if (state.waitingForNext) {
    state.current = '0.';
    state.waitingForNext = false;
  } else if (!state.current.includes('.')) {
    state.current += '.';
  }
  updateDisplay();
  playSound('decimal');
}

function toggleSign() {
  if (state.hasError || state.current === '0') return;
  state.current = state.current.startsWith('-') ? state.current.slice(1) : '-' + state.current;
  updateDisplay();
  playSound('fn');
}

function applyPercent() {
  if (state.hasError) return;
  const val = parseFloat(state.current);
  if (Number.isNaN(val)) return;
  state.current = formatNumber(val / 100);
  updateDisplay();
  playSound('fn');
}

function backspace() {
  if (state.hasError) {
    clearAll();
    playSound('backspace');
    return;
  }
  if (state.waitingForNext) {
    playSound('backspace');
    return;
  }
  if (state.current.length <= 1 || (state.current.length === 2 && state.current.startsWith('-'))) {
    state.current = '0';
  } else {
    state.current = state.current.slice(0, -1);
  }
  updateDisplay();
  playSound('backspace');
}

function chooseOperator(op) {
  if (state.hasError) clearAll();
  const inputVal = parseFloat(state.current);

  if (state.operator && !state.waitingForNext) {
    const prevVal = parseFloat(state.previous);
    const result = compute(prevVal, state.operator, inputVal);
    const formatted = formatNumber(result);
    if (formatted === 'Error') {
      state.current = 'Error';
      state.previous = null;
      state.operator = null;
      state.hasError = true;
      updateDisplay();
      playSound('error');
      return;
    }
    state.current = formatted;
    state.previous = formatted;
  } else {
    state.previous = state.current;
  }

  state.operator = op;
  state.waitingForNext = true;
  state.lastOperator = null;
  state.lastOperand = null;
  updateDisplay();
  playSound('operator');
}

function evaluate() {
  if (state.hasError) {
    playSound('error');
    return;
  }

  if (state.operator) {
    const prevVal = parseFloat(state.previous);
    const currVal = parseFloat(state.current);
    const result = compute(prevVal, state.operator, currVal);
    const formatted = formatNumber(result);

    if (formatted === 'Error') {
      state.current = 'Error';
      state.previous = null;
      state.operator = null;
      state.hasError = true;
      playSound('error');
    } else {
      state.lastOperator = state.operator;
      state.lastOperand = currVal;
      state.current = formatted;
      state.previous = null;
      state.operator = null;
      state.waitingForNext = true;
      playSound('equals');
    }
  } else if (state.lastOperator && state.lastOperand !== null) {
    const currVal = parseFloat(state.current);
    const result = compute(currVal, state.lastOperator, state.lastOperand);
    const formatted = formatNumber(result);
    if (formatted === 'Error') {
      state.current = 'Error';
      state.hasError = true;
      playSound('error');
    } else {
      state.current = formatted;
      state.waitingForNext = true;
      playSound('equals');
    }
  } else {
    playSound('equals');
  }
  updateDisplay();
}

keysEl.addEventListener('pointerdown', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  spawnRipple(btn, e.clientX, e.clientY);
});

keysEl.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;

  if (btn.dataset.digit) {
    inputDigit(btn.dataset.digit);
  } else if (btn.dataset.operator) {
    chooseOperator(btn.dataset.operator);
  } else if (btn.dataset.action === 'decimal') {
    inputDecimal();
  } else if (btn.dataset.action === 'clear') {
    clearAll();
    playSound('clear');
  } else if (btn.dataset.action === 'backspace') {
    backspace();
  } else if (btn.dataset.action === 'percent') {
    applyPercent();
  } else if (btn.dataset.action === 'sign') {
    toggleSign();
  } else if (btn.dataset.action === 'equals') {
    evaluate();
  }
});

soundToggleBtn.addEventListener('click', () => {
  state.soundEnabled = !state.soundEnabled;
  localStorage.setItem(STORAGE_KEYS.sound, String(state.soundEnabled));
  syncSoundButton();
  if (state.soundEnabled) playSound('ui');
});

modeToggleBtn.addEventListener('click', () => {
  const currentMode = document.documentElement.dataset.mode;
  const nextMode = currentMode === 'dark' ? 'light' : 'dark';
  const currentPalette = document.documentElement.dataset.palette || 'emerald';
  localStorage.setItem(STORAGE_KEYS.mode, nextMode);
  applyTheme(currentPalette, nextMode);
  playSound('ui');
});

paletteButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const nextPalette = btn.dataset.paletteBtn;
    const currentMode = document.documentElement.dataset.mode || 'dark';
    localStorage.setItem(STORAGE_KEYS.palette, nextPalette);
    applyTheme(nextPalette, currentMode);
    playSound('ui');
  });
});

document.addEventListener('keydown', (e) => {
  if (e.key >= '0' && e.key <= '9') {
    triggerKeyVisual(keysEl.querySelector(`[data-digit="${e.key}"]`));
    inputDigit(e.key);
  } else if (e.key === '.') {
    triggerKeyVisual(keysEl.querySelector('[data-action="decimal"]'));
    inputDecimal();
  } else if (['+', '-', '*', '/'].includes(e.key)) {
    e.preventDefault();
    triggerKeyVisual(keysEl.querySelector(`[data-operator="${e.key}"]`));
    chooseOperator(e.key);
  } else if (e.key === 'Enter' || e.key === '=') {
    e.preventDefault();
    triggerKeyVisual(keysEl.querySelector('[data-action="equals"]'));
    evaluate();
  } else if (e.key === 'Backspace') {
    triggerKeyVisual(keysEl.querySelector('[data-action="backspace"]'));
    backspace();
  } else if (e.key === 'Escape') {
    triggerKeyVisual(keysEl.querySelector('[data-action="clear"]'));
    clearAll();
    playSound('clear');
  } else if (e.key === '%') {
    triggerKeyVisual(keysEl.querySelector('[data-action="percent"]'));
    applyPercent();
  }
});

initTheme();
syncSoundButton();
updateDisplay();
