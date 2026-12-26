import { db } from './db.js';
import { users, history } from './schema.js';
import { and, desc, eq } from 'drizzle-orm';
import { compare, hash } from 'bcrypt-ts';
import { createHash } from 'node:crypto';
import { SessionService } from './session.service.js';
import { BadRequest, LIMITS } from './validate.js';

const SALT_ROUNDS = 10;

// bcrypt ignores everything after the first 72 bytes, so two long keys that
// start the same would both unlock an account. New hashes run the key through
// SHA-256 first (44 characters, always under the limit) and are marked "v2$".
const V2 = 'v2$';
const prehash = (syncKey) => createHash('sha256').update(syncKey, 'utf8').digest('base64');
const hashSyncKey = async (syncKey) => V2 + (await hash(prehash(syncKey), SALT_ROUNDS));
const checkSyncKey = (syncKey, stored) =>
  stored.startsWith(V2)
    ? compare(prehash(syncKey), stored.slice(V2.length))
    : compare(syncKey, stored); // older hash: upgraded below after a successful sign-in

const isUniqueViolation = (err) =>
  /^SQLITE_CONSTRAINT_(PRIMARYKEY|UNIQUE)$/.test(err?.code ?? err?.cause?.code ?? '');

const toRow = (username) => (item) => ({ username, ...item });

export const SyncService = {
  // Sign in (or create the account), merge the browser's history and start a
  // session. All database writes happen in one transaction: if any part fails,
  // nothing is saved — no half-created account, no partial history.
  // Returns null when the sync key is wrong.
  async enableSyncWorkflow(username, syncKey, items, isRetry = false) {
    const existingUser = db.select().from(users).where(eq(users.username, username)).get();

    // Hashing is slow and async, so it happens before the (synchronous) transaction.
    let newHash = null;
    if (existingUser) {
      if (!(await checkSyncKey(syncKey, existingUser.syncKeyHash))) return null;
      if (!existingUser.syncKeyHash.startsWith(V2)) newHash = await hashSyncKey(syncKey);
    } else {
      if (syncKey.length < LIMITS.syncKeyMin) {
        throw new BadRequest(`A new sync key must be at least ${LIMITS.syncKeyMin} characters.`);
      }
      newHash = await hashSyncKey(syncKey);
    }

    let sessionId;
    try {
      sessionId = db.transaction((tx) => {
        if (!existingUser) {
          tx.insert(users).values({ username, syncKeyHash: newHash }).run();
        } else if (newHash) {
          tx.update(users)
            .set({ syncKeyHash: newHash })
            .where(and(eq(users.username, username), eq(users.syncKeyHash, existingUser.syncKeyHash)))
            .run();
        }
        if (items.length > 0) {
          tx.insert(history)
            .values(items.map(toRow(username)))
            .onConflictDoNothing({ target: [history.username, history.clientId] })
            .run();
        }
        return SessionService.insertSession(tx, username);
      });
    } catch (err) {
      // Someone created this username between our check and our insert:
      // start again once, now checking the key against their account.
      if (!existingUser && !isRetry && isUniqueViolation(err)) {
        return this.enableSyncWorkflow(username, syncKey, items, true);
      }
      throw err;
    }

    return { sessionId, history: this.getUserHistory(username) };
  },

  // Saving the same clientId twice keeps one copy.
  addCalculation(username, item) {
    db.insert(history)
      .values(toRow(username)(item))
      .onConflictDoNothing({ target: [history.username, history.clientId] })
      .run();
    return item;
  },

  // Newest first, with the ID and time each calculation was made.
  getUserHistory(username) {
    return db
      .select({
        clientId: history.clientId,
        expression: history.expression,
        result: history.result,
        createdAt: history.createdAt,
      })
      .from(history)
      .where(eq(history.username, username))
      .orderBy(desc(history.createdAt), desc(history.id))
      .all();
  },

  async clearUserHistory(username) {
    await db.delete(history).where(eq(history.username, username));
  }
};
