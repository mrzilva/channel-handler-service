/**
 * Execution Repository
 * Database operations for task buy executions
 */

import { getDatabase } from '../init';
import { ExecutionRecord } from '../../types/interfaces';
import logger from '../../utils/logger';

// Type definitions for database rows
type ExecutionRow = {
  id: number;
  task_id: number;
  user_id: string;
  channel_id: string;
  channel_name?: string;
  token_address: string;
  token_symbol?: string;
  transaction_sign?: string;
  amount: number;
  status: string;
  execution_reason?: string;
  error_message?: string;
  created_at: string;
  processed_at?: string;
};

type CountRow = {
  count: number;
};

type TotalRow = {
  total: number;
};

/**
 * Record a buy execution
 * Verifies task ownership before recording to prevent creating fake executions for other users' tasks
 */
export async function recordExecution(execution: ExecutionRecord): Promise<number> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    // First, verify that the task belongs to the user
    const verifySQL = 'SELECT 1 FROM tasks WHERE id = ? AND user_id = ? LIMIT 1';

    db.get(verifySQL, [execution.taskId, execution.userId], (verifyErr, row) => {
      if (verifyErr) {
        logger.error('Failed to verify task ownership', verifyErr);
        reject(verifyErr);
        return;
      }

      if (!row) {
        logger.error('Task ownership verification failed', {
          taskId: execution.taskId,
          userId: execution.userId
        });
        reject(new Error('Task not found or access denied'));
        return;
      }

      // Task ownership verified, proceed with insert
      const sql = `
        INSERT INTO task_executions (
          task_id, user_id, channel_id, channel_name, token_address,
          token_symbol, transaction_sign, amount, status,
          execution_reason, error_message, processed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;

      db.run(sql, [
        execution.taskId,
        execution.userId,
        execution.channelId,
        execution.channelName,
        execution.tokenAddress,
        execution.tokenSymbol,
        execution.transactionSign,
        execution.amount,
        execution.status,
        execution.executionReason,
        execution.errorMessage,
        execution.processedAt || new Date().toISOString()
      ], function(err) {
        if (err) {
          logger.error('Failed to record execution', err);
          reject(err);
        } else {
          logger.info('Execution recorded', { id: this.lastID, userId: execution.userId });
          resolve(this.lastID);
        }
      });
    });
  });
}

/**
 * Update execution status
 * Includes ownership verification to prevent cross-user execution tampering
 */
export async function updateExecutionStatus(
  id: number,
  userId: string,
  status: 'success' | 'failed',
  transactionSign?: string,
  errorMessage?: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    const sql = `
      UPDATE task_executions
      SET status = ?, transaction_sign = ?, error_message = ?, processed_at = CURRENT_TIMESTAMP
      WHERE id = ? AND user_id = ?
    `;

    db.run(sql, [status, transactionSign, errorMessage, id, userId], function(err) {
      if (err) {
        logger.error('Failed to update execution status', err);
        reject(err);
      } else if (this.changes === 0) {
        logger.error('Execution not found or access denied', { id, userId });
        reject(new Error('Execution not found or access denied'));
      } else {
        logger.info('Execution status updated', { id, status, userId });
        resolve();
      }
    });
  });
}

/**
 * Get user's execution history
 */
export async function getUserExecutions(
  userId: string,
  limit: number = 10,
  offset: number = 0
): Promise<{ executions: ExecutionRecord[], total: number }> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    // Get total count
    db.get(
      'SELECT COUNT(*) as total FROM task_executions WHERE user_id = ?',
      [userId],
      (err, countRow: TotalRow | undefined) => {
        if (err) {
          logger.error('Failed to count executions', err);
          reject(err);
          return;
        }

        // Get executions
        const sql = `
          SELECT * FROM task_executions
          WHERE user_id = ?
          ORDER BY created_at DESC
          LIMIT ? OFFSET ?
        `;

        db.all(sql, [userId, limit, offset], (err, rows: ExecutionRow[]) => {
          if (err) {
            logger.error('Failed to get user executions', err);
            reject(err);
          } else {
            const executions: ExecutionRecord[] = rows.map(row => ({
              id: row.id,
              taskId: row.task_id,
              userId: row.user_id,
              channelId: row.channel_id,
              channelName: row.channel_name,
              tokenAddress: row.token_address,
              tokenSymbol: row.token_symbol,
              transactionSign: row.transaction_sign,
              amount: row.amount,
              status: row.status as 'success' | 'failed' | 'pending',
              executionReason: row.execution_reason,
              errorMessage: row.error_message,
              createdAt: new Date(row.created_at),
              processedAt: row.processed_at ? new Date(row.processed_at) : undefined
            }));

            resolve({
              executions,
              total: countRow?.total || 0
            });
          }
        });
      }
    );
  });
}

/**
 * Check if token was already bought by user (successful executions only)
 */
export async function checkDuplicateBuy(
  userId: string,
  tokenAddress: string
): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    const sql = `
      SELECT COUNT(*) as count
      FROM task_executions
      WHERE user_id = ? AND token_address = ? AND status = 'success'
    `;

    db.get(sql, [userId, tokenAddress], (err, row: CountRow | undefined) => {
      if (err) {
        logger.error('Failed to check duplicate buy', err);
        reject(err);
      } else {
        resolve((row?.count || 0) > 0);
      }
    });
  });
}

/**
 * Check if token has any execution attempt by user (any status)
 * Used for firstBuyOnly feature - skips tokens after first attempt regardless of result
 */
export async function checkAnyExecution(
  userId: string,
  tokenAddress: string
): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    const sql = `
      SELECT COUNT(*) as count
      FROM task_executions
      WHERE user_id = ? AND token_address = ?
    `;

    db.get(sql, [userId, tokenAddress], (err, row: CountRow | undefined) => {
      if (err) {
        logger.error('Failed to check any execution', err);
        reject(err);
      } else {
        resolve((row?.count || 0) > 0);
      }
    });
  });
}

/**
 * Count successful buys for a specific token by user
 * Used for maxBuysPerToken feature - limits number of successful buys
 */
export async function countSuccessfulBuys(
  userId: string,
  tokenAddress: string
): Promise<number> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    const sql = `
      SELECT COUNT(*) as count
      FROM task_executions
      WHERE user_id = ? AND token_address = ? AND status = 'success'
    `;

    db.get(sql, [userId, tokenAddress], (err, row: CountRow | undefined) => {
      if (err) {
        logger.error('Failed to count successful buys', err);
        reject(err);
      } else {
        resolve(row?.count || 0);
      }
    });
  });
}

/**
 * Update channel stats after execution
 */
export async function updateChannelStats(
  channelId: string,
  messagesProcessed: number,
  tokensDetected: number,
  successfulBuys: number,
  failedBuys: number
): Promise<void> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    const sql = `
      INSERT INTO channel_stats (
        channel_id, messages_processed, tokens_detected, successful_buys, failed_buys, last_message_at
      ) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(channel_id) DO UPDATE SET
        messages_processed = messages_processed + excluded.messages_processed,
        tokens_detected = tokens_detected + excluded.tokens_detected,
        successful_buys = successful_buys + excluded.successful_buys,
        failed_buys = failed_buys + excluded.failed_buys,
        last_message_at = excluded.last_message_at
    `;

    db.run(sql, [channelId, messagesProcessed, tokensDetected, successfulBuys, failedBuys], (err) => {
      if (err) {
        logger.error('Failed to update channel stats', err);
        reject(err);
      } else {
        resolve();
      }
    });
  });
}