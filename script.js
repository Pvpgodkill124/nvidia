const historyEl = document.getElementById('history');
const resultEl = document.getElementById('result');
const keysEl = document.getElementById('keys');
const operatorButtons = document.querySelectorAll('[data-operator]');

const state = {
  current: '0',
  previous: null,
  operator: null,
  waitingForNext: false,
  lastOperator: null,
  lastOperand: null,
  hasError: false
};

const operatorSymbols = {
  '+': '+',
  '-': '−',
  '*': '×',
  '/': '÷'
};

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
}

function toggleSign() {
  if (state.hasError || state.current === '0') return;
  state.current = state.current.startsWith('-') ? state.current.slice(1) : '-' + state.current;
  updateDisplay();
}

function applyPercent() {
  if (state.hasError) return;
  const val = parseFloat(state.current);
  if (Number.isNaN(val)) return;
  state.current = formatNumber(val / 100);
  updateDisplay();
}

function backspace() {
  if (state.hasError) {
    clearAll();
    return;
  }
  if (state.waitingForNext) return;
  if (state.current.length <= 1 || (state.current.length === 2 && state.current.startsWith('-'))) {
    state.current = '0';
  } else {
    state.current = state.current.slice(0, -1);
  }
  updateDisplay();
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
}

function evaluate() {
  if (state.hasError) return;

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
    } else {
      state.lastOperator = state.operator;
      state.lastOperand = currVal;
      state.current = formatted;
      state.previous = null;
      state.operator = null;
      state.waitingForNext = true;
    }
  } else if (state.lastOperator && state.lastOperand !== null) {
    const currVal = parseFloat(state.current);
    const result = compute(currVal, state.lastOperator, state.lastOperand);
    const formatted = formatNumber(result);
    if (formatted === 'Error') {
      state.current = 'Error';
      state.hasError = true;
    } else {
      state.current = formatted;
      state.waitingForNext = true;
    }
  }
  updateDisplay();
}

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

document.addEventListener('keydown', (e) => {
  if (e.key >= '0' && e.key <= '9') {
    inputDigit(e.key);
  } else if (e.key === '.') {
    inputDecimal();
  } else if (['+', '-', '*', '/'].includes(e.key)) {
    e.preventDefault();
    chooseOperator(e.key);
  } else if (e.key === 'Enter' || e.key === '=') {
    e.preventDefault();
    evaluate();
  } else if (e.key === 'Backspace') {
    backspace();
  } else if (e.key === 'Escape') {
    clearAll();
  } else if (e.key === '%') {
    applyPercent();
  }
});

updateDisplay();
