import { SyncService } from "./sync.service.js";
import { SessionService } from "./session.service.js";
import { createLimiter } from "./rate-limit.js";
import { parseCredentials, parseCalculation, parseHistoryList } from "./validate.js";

const FIFTEEN_MINUTES = 15 * 60 * 1000;
// Every sign-in attempt from one address, and wrong keys for one username.
const attemptsPerIp = createLimiter({ max: 30, windowMs: FIFTEEN_MINUTES });
const failuresPerUser = createLimiter({ max: 10, windowMs: FIFTEEN_MINUTES });

const tooMany = (res, seconds) => {
  res.set("Retry-After", String(seconds));
  return res.status(429).json({
    error: `Too many sign-in attempts. Try again in ${Math.ceil(seconds / 60)} minute(s).`
  });
};

const requireSession = async (req, res) => {
  const username = await SessionService.validateSession(req.headers["x-session-id"]);
  if (!username) res.status(401).json({ error: "Unauthorized. Invalid session." });
  return username;
};

export const SyncController = {
  // 1. Enable Sync / Authenticate
  async enableSync(req, res) {
    const body = req.body ?? {};
    const ipKey = `ip:${req.ip}`;

    const ipWait = attemptsPerIp.retryAfter(ipKey);
    if (ipWait) return tooMany(res, ipWait);
    attemptsPerIp.hit(ipKey);

    const { username, syncKey } = parseCredentials(body);
    const userKey = `user:${username}`;
    const userWait = failuresPerUser.retryAfter(userKey);
    if (userWait) return tooMany(res, userWait);

    const items = parseHistoryList(body.localHistory);
    const result = await SyncService.enableSyncWorkflow(username, syncKey, items);

    if (!result) {
      failuresPerUser.hit(userKey);
      return res.status(401).json({
        error: "Invalid sync key for this username."
      });
    }

    failuresPerUser.reset(userKey);
    return res.json(result);
  },

  // 2. Add a single calculation to history
  async addCalculation(req, res) {
    const username = await requireSession(req, res);
    if (!username) return;

    const calculation = SyncService.addCalculation(username, parseCalculation(req.body ?? {}));
    return res.json(calculation);
  },

  // 3. Get all calculation history for the user
  async getUserHistory(req, res) {
    const username = await requireSession(req, res);
    if (!username) return;

    return res.json({ history: SyncService.getUserHistory(username) });
  },

  // 4. Clear all history for the user
  async clearUserHistory(req, res) {
    const username = await requireSession(req, res);
    if (!username) return;

    await SyncService.clearUserHistory(username);
    return res.json({
      message: "History cleared successfully."
    });
  },

  // 5. Logout
  async logout(req, res) {
    const sessionId = req.headers["x-session-id"];

    if (typeof sessionId === "string" && sessionId) {
      await SessionService.deleteSession(sessionId);
    }

    return res.json({
      message: "Logged out successfully. Session revoked."
    });
  }
};
