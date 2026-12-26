// utils.js
export const MAX_DIGITS = 12;
export const OPERATORS = ["+", "-", "*", "/"];
export const INVALID_RESULTS = ["Infinity", "-Infinity", "NaN", "Error"];

export const isOperator = (char) => OPERATORS.includes(char);
export const isInvalidResult = (value) => INVALID_RESULTS.includes(value);

// A "+" or "-" right after "e" is part of a number in scientific notation
// (1e-7, 1e+21), not an operator.
export const isExponentSign = (text, index) =>
  (text[index] === "+" || text[index] === "-") && text[index - 1] === "e";

export const applyOperation = (left, right, operator) => {
  switch (operator) {
    case "+": return left + right;
    case "-": return left - right;
    case "*": return left * right;
    case "/": return right === 0 ? NaN : left / right;
    default:  return right;
  }
};

// Splits "12+-3*1e-7" into ["12", "+", "-3", "*", "1e-7"].
// A "-" with no number before it is a sign, not subtraction.
export const tokenize = (expression) => {
  const tokens = [];
  let current = "";
  for (let i = 0; i < expression.length; i++) {
    const char = expression[i];
    if (isOperator(char) && current !== "" && !isExponentSign(expression, i)) {
      tokens.push(current, char);
      current = "";
    } else {
      current += char;
    }
  }
  tokens.push(current);
  return tokens;
};

// Evaluates left to right (no BODMAS), as the calculator always has.
export const evaluate = (expression) => {
  const tokens = tokenize(expression);
  let result = parseFloat(tokens[0]);
  for (let i = 1; i < tokens.length; i += 2) {
    result = applyOperation(result, parseFloat(tokens[i + 1]), tokens[i]);
  }
  return result;
};

// Drops trailing zeros from the mantissa only: "1.50000e+9" -> "1.5e+9".
const trimExponential = (text) => {
  const [mantissa, exponent] = text.split("e");
  const trimmed = mantissa.includes(".") ? mantissa.replace(/\.?0+$/, "") : mantissa;
  return `${trimmed}e${exponent}`;
};

// Returns the most precise form of `value` that fits in `maxDigits` characters,
// using scientific notation only when the plain number cannot fit.
export const formatResult = (value, maxDigits = MAX_DIGITS) => {
  if (!Number.isFinite(value)) return "Error";
  const plain = String(value);
  if (plain.length <= maxDigits) return plain;

  for (let precision = maxDigits; precision >= 1; precision--) {
    const rounded = Number(value.toPrecision(precision));
    const asPlain = String(rounded);
    if (asPlain.length <= maxDigits) return asPlain;
    const asExponential = trimExponential(rounded.toExponential(precision - 1));
    if (asExponential.length <= maxDigits) return asExponential;
  }
  return "Error";
};
