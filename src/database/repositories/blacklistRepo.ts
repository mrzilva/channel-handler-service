/**
 * Token Blacklist Repository
 * Handles database operations for task-level token blacklists
 */

import { getDatabase } from '../init';
import { dbAll, dbGet, dbRun } from '../init';
import { TokenBlacklistEntry } from '../../types/interfaces';
import logger from '../../utils/logger';
import { randomUUID } from 'crypto';

/**
 * Check if a token is blacklisted for a specific task (hot path)
 * This is called on every token detection, must be fast
 */
export async function isTokenBlacklisted(
  taskId: number,
  tokenAddress: string
): Promise<boolean> {
  try {
    const row = await dbGet(
      'SELECT 1 FROM task_token_blacklist WHERE task_id = ? AND token_address = ? LIMIT 1',
      [taskId, tokenAddress]
    );
    return !!row;
  } catch (error) {
    logger.error('Failed to check token blacklist', { error, taskId, tokenAddress });
    return false; // Fail open - don't block buys on DB errors
  }
}

/**
 * Add a token to the blacklist for a specific task
 */
export async function addTokenToBlacklist(
  taskId: number,
  userId: string,
  tokenAddress: string,
  reason?: string
): Promise<void> {
  try {
    const uuid = randomUUID();
    await dbRun(
      `INSERT INTO task_token_blacklist (uuid, task_id, token_address, reason, added_by)
       VALUES (?, ?, ?, ?, ?)`,
      [uuid, taskId, tokenAddress, reason || null, userId]
    );
    logger.info('Token added to blacklist', { taskId, tokenAddress, userId, uuid });
  } catch (error: any) {
    // Check if it's a duplicate entry error (UNIQUE constraint)
    if (error.code === 'SQLITE_CONSTRAINT' && error.message.includes('UNIQUE')) {
      logger.info('Token already in blacklist', { taskId, tokenAddress });
      return; // Silently succeed if already blacklisted
    }
    logger.error('Failed to add token to blacklist', { error, taskId, tokenAddress });
    throw error;
  }
}

/**
 * Remove a token from the blacklist for a specific task
 * INTERNAL USE ONLY - Requires task ownership verification before calling
 * For API use, prefer removeTokenFromBlacklistByUuid() with router verification
 */
export async function removeTokenFromBlacklist(
  taskId: number,
  userId: string,
  tokenAddress: string
): Promise<boolean> {
  try {
    // Verify task ownership before deletion
    const task = await dbGet(
      'SELECT 1 FROM tasks WHERE id = ? AND user_id = ? LIMIT 1',
      [taskId, userId]
    );

    if (!task) {
      logger.error('Task ownership verification failed for blacklist removal', { taskId, userId });
      throw new Error('Task not found or access denied');
    }

    // Ownership verified, proceed with deletion
    const result = await dbRun(
      'DELETE FROM task_token_blacklist WHERE task_id = ? AND token_address = ?',
      [taskId, tokenAddress]
    );
    const removed = result.changes > 0;
    if (removed) {
      logger.info('Token removed from blacklist', { taskId, tokenAddress, userId });
    }
    return removed;
  } catch (error) {
    logger.error('Failed to remove token from blacklist', { error, taskId, tokenAddress });
    throw error;
  }
}

/**
 * Remove a token from the blacklist by UUID
 * Used by API endpoints for compact identifiers (Telegram button compatibility)
 * Returns the task_id of the removed entry so caller can identify which task was modified
 */
export async function removeTokenFromBlacklistByUuid(
  uuid: string
): Promise<{ removed: boolean; taskId?: number }> {
  try {
    // First, get the task_id before deleting
    const entry = await dbGet(
      'SELECT task_id FROM task_token_blacklist WHERE uuid = ?',
      [uuid]
    );

    if (!entry) {
      return { removed: false };
    }

    const result = await dbRun(
      'DELETE FROM task_token_blacklist WHERE uuid = ?',
      [uuid]
    );

    const removed = result.changes > 0;
    if (removed) {
      logger.info('Token removed from blacklist by UUID', { uuid, taskId: entry.task_id });
    }
    return { removed, taskId: entry.task_id };
  } catch (error) {
    logger.error('Failed to remove token from blacklist by UUID', { error, uuid });
    throw error;
  }
}

/**
 * Get all blacklisted tokens for a specific task
 */
export async function getTaskBlacklist(
  taskId: number,
  options?: {
    limit?: number;
    offset?: number;
  }
): Promise<TokenBlacklistEntry[]> {
  try {
    const limit = options?.limit || 100;
    const offset = options?.offset || 0;

    const rows = await dbAll(
      `SELECT id, uuid, task_id, token_address, reason, added_by, added_at
       FROM task_token_blacklist
       WHERE task_id = ?
       ORDER BY added_at DESC
       LIMIT ? OFFSET ?`,
      [taskId, limit, offset]
    );

    return rows.map((row: any) => ({
      id: row.id,
      uuid: row.uuid,
      taskId: row.task_id,
      tokenAddress: row.token_address,
      reason: row.reason,
      addedBy: row.added_by,
      addedAt: new Date(row.added_at)
    }));
  } catch (error) {
    logger.error('Failed to get task blacklist', { error, taskId });
    throw error;
  }
}

/**
 * Count blacklisted tokens for a specific task
 */
export async function countTaskBlacklist(taskId: number): Promise<number> {
  try {
    const row = await dbGet(
      'SELECT COUNT(*) as count FROM task_token_blacklist WHERE task_id = ?',
      [taskId]
    );
    return row?.count || 0;
  } catch (error) {
    logger.error('Failed to count task blacklist', { error, taskId });
    throw error;
  }
}

/**
 * Add multiple tokens to the blacklist at once (bulk import)
 * Uses a transaction for atomicity and performance
 */
export async function bulkAddTokens(
  taskId: number,
  userId: string,
  tokenAddresses: string[],
  reason?: string
): Promise<{ added: number; skipped: number }> {
  const db = getDatabase();
  let added = 0;
  let skipped = 0;

  return new Promise((resolve, reject) => {
    db.serialize(() => {
      db.run('BEGIN TRANSACTION', (err) => {
        if (err) {
          logger.error('Failed to begin transaction', { error: err });
          reject(err);
          return;
        }

        let completed = 0;
        const total = tokenAddresses.length;

        // Prepare statement for reuse
        const stmt = db.prepare(
          `INSERT OR IGNORE INTO task_token_blacklist (uuid, task_id, token_address, reason, added_by)
           VALUES (?, ?, ?, ?, ?)`
        );

        // Insert all tokens
        for (const tokenAddress of tokenAddresses) {
          const uuid = randomUUID();
          stmt.run([uuid, taskId, tokenAddress, reason || null, userId], function(err) {
            if (err) {
              logger.error('Failed to insert token in bulk', { error: err, tokenAddress });
              // Rollback on error
              db.run('ROLLBACK', () => {
                reject(err);
              });
              return;
            }

            // Check if row was inserted (changes > 0) or ignored (duplicate)
            if (this.changes > 0) {
              added++;
            } else {
              skipped++;
            }

            completed++;

            // When all done, commit transaction
            if (completed === total) {
              stmt.finalize((finalizeErr) => {
                if (finalizeErr) {
                  logger.error('Failed to finalize statement', { error: finalizeErr });
                  db.run('ROLLBACK', () => {
                    reject(finalizeErr);
                  });
                  return;
                }

                db.run('COMMIT', (commitErr) => {
                  if (commitErr) {
                    logger.error('Failed to commit transaction', { error: commitErr });
                    reject(commitErr);
                    return;
                  }

                  logger.info('Bulk add to blacklist completed', { taskId, added, skipped, total });
                  resolve({ added, skipped });
                });
              });
            }
          });
        }
      });
    });
  });
}

/**
 * Clear all blacklisted tokens for a specific task
 */
export async function clearTaskBlacklist(taskId: number): Promise<number> {
  try {
    const result = await dbRun(
      'DELETE FROM task_token_blacklist WHERE task_id = ?',
      [taskId]
    );
    const count = result.changes;
    logger.info('Task blacklist cleared', { taskId, count });
    return count;
  } catch (error) {
    logger.error('Failed to clear task blacklist', { error, taskId });
    throw error;
  }
}
