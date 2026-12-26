// main.js — calculator UI
import {
  MAX_DIGITS,
  isOperator,
  isInvalidResult,
  evaluate,
  formatResult,
} from "./utils.js";
import { syncApi } from "./api.js";
import { historyStore } from "./storage.js";
import { flushPending } from "./sync.js";

const display = document.getElementById("inputString");
const errorLabel = document.querySelector(".display__error");
const keypad = document.getElementById("keypad");
const resetButton = document.querySelector('[data-action="reset"]');

// Never cuts the text: results are already formatted to fit, and typing is
// stopped at MAX_DIGITS in appendValue.
const setDisplay = (value) => {
  const text = String(value);
  display.textContent = text;
  display.scrollLeft = display.scrollWidth;
  errorLabel.style.display = text.length >= MAX_DIGITS ? "inline" : "none";
};

const appendValue = (value) => {
  const current = display.textContent.trim();

  if (isInvalidResult(current)) {
    setDisplay(isOperator(value) ? "0" + value : value);
    return;
  }

  if (isOperator(value)) {
    if (current === "0" && value !== "-") return;
    if (isOperator(current.slice(-1))) {
      setDisplay(current.slice(0, -1) + value);
      return;
    }
    if (current.length >= MAX_DIGITS) return;
    setDisplay(current + value);
    return;
  }

  if (current === "0") {
    setDisplay(value);
    return;
  }
  if (current.length >= MAX_DIGITS) return;
  setDisplay(current + value);
};

const clearLast = () => {
  const current = display.textContent.trim();
  if (isInvalidResult(current) || current.length <= 1) {
    setDisplay("0");
    return;
  }
  // Don't leave half an exponent behind ("1e-7" -> "1e-" -> "1").
  const next = current.slice(0, -1).replace(/e[+-]?$/, "");
  setDisplay(next === "" || next === "-" ? "0" : next);
};

const resetAll = () => setDisplay("0");

const calculate = async () => {
  const expression = display.textContent.trim();
  if (isInvalidResult(expression)) { setDisplay("0"); return; }
  if (isOperator(expression.slice(-1))) {
    setDisplay(expression.slice(0, -1) || "0");
    return;
  }

  const rawResult = evaluate(expression);
  const formattedResult = formatResult(rawResult, MAX_DIGITS);

  setDisplay(formattedResult);

  if (isInvalidResult(formattedResult)) return;

  // Always save locally first. If signed in, upload everything not yet in the
  // cloud, oldest first, so a failed upload is retried on the next calculation.
  historyStore.add(expression, formattedResult, false);
  if (syncApi.isSignedIn()) await flushPending();
};

keypad.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-value], button[data-action]");
  if (!button) return;
  if (button.dataset.action === "equals") return calculate();
  if (button.dataset.action === "clear") return clearLast();
  appendValue(button.dataset.value);
});

if (resetButton) resetButton.addEventListener("click", resetAll);

document.addEventListener("keydown", (event) => {
  const target = event.target;
  if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
  const { key } = event;
  if (/^[0-9]$/.test(key) || isOperator(key)) {
    appendValue(key);
  } else if (key === "Enter" || key === "=") {
    event.preventDefault();
    calculate();
  } else if (key === "Backspace") {
    clearLast();
  } else if (key === "Escape") {
    resetAll();
  }
});