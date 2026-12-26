import { randomUUID } from 'node:crypto';

export const LIMITS = {
  usernameMax: 64,
  syncKeyMin: 8,      // only enforced when creating an account
  syncKeyMax: 256,
  textMax: 64,        // expression and result
  historyItemsMax: 500,
};

const EARLIEST_TIME = Date.UTC(2020, 0, 1);
const CLIENT_ID = /^[A-Za-z0-9_-]{1,64}$/;

// Thrown for anything the client sent wrong; the error handler answers 400.
export class BadRequest extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
    this.expose = true;
  }
}

const requireText = (value, name, max) => {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new BadRequest(`${name} is required and must be text.`);
  }
  if (value.length > max) throw new BadRequest(`${name} must be at most ${max} characters.`);
  return value;
};

export function parseCredentials(body) {
  const username = requireText(body.username, 'Username', LIMITS.usernameMax).trim();
  const syncKey = requireText(body.syncKey, 'Sync key', LIMITS.syncKeyMax);
  return { username, syncKey };
}

// One calculation from the browser. Missing or bad IDs and times are replaced
// rather than rejected, so older copies of the frontend keep working.
export function parseCalculation(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    throw new BadRequest('Each calculation must be an object.');
  }
  const expression = requireText(item.expression, 'Expression', LIMITS.textMax);
  const result = requireText(item.result, 'Result', LIMITS.textMax);
  const clientId =
    typeof item.clientId === 'string' && CLIENT_ID.test(item.clientId) ? item.clientId : randomUUID();
  const now = Date.now();
  const createdAt =
    Number.isInteger(item.createdAt) && item.createdAt >= EARLIEST_TIME && item.createdAt <= now + 86_400_000
      ? item.createdAt
      : now;
  return { clientId, expression, result, createdAt };
}

export function parseHistoryList(value) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw new BadRequest('localHistory must be a list.');
  if (value.length > LIMITS.historyItemsMax) {
    throw new BadRequest(`localHistory can hold at most ${LIMITS.historyItemsMax} items.`);
  }
  return value.map(parseCalculation);
}
