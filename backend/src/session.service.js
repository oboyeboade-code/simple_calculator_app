import { db } from './db.js';
import { sessions } from './schema.js';
import { eq, and, gt } from 'drizzle-orm';
import { randomBytes } from 'crypto';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export const SessionService = {
  // Generate a cryptographically secure token and save it for 7 days.
  // Takes the open transaction so the session is only kept if sign-in completes.
  insertSession(tx, username) {
    const sessionId = randomBytes(32).toString('hex');
    tx.insert(sessions).values({
      id: sessionId,
      username,
      expiresAt: Date.now() + SEVEN_DAYS_MS
    }).run();
    return sessionId;
  },

  // Check if a session is real and still active
  async validateSession(sessionId) {
    if (typeof sessionId !== 'string' || !sessionId) return null;

    const record = await db
      .select()
      .from(sessions)
      .where(
        and(
          eq(sessions.id, sessionId),
          gt(sessions.expiresAt, Date.now())
        )
      )
      .get();

    return record ? record.username : null;
  },

  // Explicitly kill a session (Logout)
  async deleteSession(sessionId) {
    await db.delete(sessions).where(eq(sessions.id, sessionId));
  }
};
