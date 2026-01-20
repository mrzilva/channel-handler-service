/**
 * Account Repository
 * Database operations for telegram_accounts and account_channels tables
 */

import { dbAll, dbGet, dbRun } from '../init';
import { TelegramAccount, AccountChannelStatus } from '../../types/interfaces';
import logger from '../../utils/logger';
import { randomUUID } from 'crypto';

/**
 * Get all active accounts
 */
export async function getAllActiveAccounts(): Promise<TelegramAccount[]> {
  try {
    const rows = await dbAll(`
      SELECT * FROM telegram_accounts
      WHERE is_active = 1
      ORDER BY id ASC
    `) as any[];

    return rows.map(mapRowToAccount);
  } catch (error) {
    logger.error('Failed to get active accounts', { error });
    throw error;
  }
}

/**
 * Get account by ID
 */
export async function getAccountById(id: number): Promise<TelegramAccount | null> {
  try {
    const row = await dbGet(`
      SELECT * FROM telegram_accounts WHERE id = ?
    `, [id]) as any;

    return row ? mapRowToAccount(row) : null;
  } catch (error) {
    logger.error('Failed to get account by ID', { error, id });
    throw error;
  }
}

/**
 * Get account by UUID
 */
export async function getAccountByUuid(uuid: string): Promise<TelegramAccount | null> {
  try {
    const row = await dbGet(`
      SELECT * FROM telegram_accounts WHERE uuid = ?
    `, [uuid]) as any;

    return row ? mapRowToAccount(row) : null;
  } catch (error) {
    logger.error('Failed to get account by UUID', { error, uuid });
    throw error;
  }
}

/**
 * Add new account
 */
export async function addAccount(account: {
  accountName: string;
  phoneNumber: string;
  telegramUserId?: string;
  sessionString: string;
  apiId: number;
  apiHash: string;
  addedBy?: string;
}): Promise<number> {
  try {
    const uuid = randomUUID();
    const result = await dbRun(`
      INSERT INTO telegram_accounts (
        uuid, account_name, phone_number, telegram_user_id, session_string, api_id, api_hash, added_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [uuid, account.accountName, account.phoneNumber, account.telegramUserId || null, account.sessionString, account.apiId, account.apiHash, account.addedBy || null]);

    logger.info('Account added', { accountId: result.lastID, accountName: account.accountName, telegramUserId: account.telegramUserId });
    return result.lastID;
  } catch (error) {
    logger.error('Failed to add account', { error, accountName: account.accountName });
    throw error;
  }
}

/**
 * Update account connection status
 */
export async function updateConnectionStatus(
  accountId: number,
  isConnected: boolean,
  disconnectReason?: string
): Promise<void> {
  try {
    await dbRun(`
      UPDATE telegram_accounts
      SET is_connected = ?,
          last_connected_at = CASE WHEN ? = 1 THEN CURRENT_TIMESTAMP ELSE last_connected_at END,
          last_disconnect_reason = ?
      WHERE id = ?
    `, [isConnected ? 1 : 0, isConnected ? 1 : 0, disconnectReason || null, accountId]);

    logger.debug('Account connection status updated', { accountId, isConnected });
  } catch (error) {
    logger.error('Failed to update connection status', { error, accountId });
    throw error;
  }
}

/**
 * Increment messages processed counter
 */
export async function incrementMessagesProcessed(accountId: number): Promise<void> {
  try {
    await dbRun(`
      UPDATE telegram_accounts
      SET messages_processed = messages_processed + 1
      WHERE id = ?
    `, [accountId]);
  } catch (error) {
    logger.error('Failed to increment messages processed', { error, accountId });
    // Don't throw - this is not critical
  }
}

/**
 * Update telegram user ID for an account
 * Used to populate telegramUserId for existing accounts that were added before this field existed
 */
export async function updateTelegramUserId(
  accountId: number,
  telegramUserId: string
): Promise<void> {
  try {
    await dbRun(`
      UPDATE telegram_accounts
      SET telegram_user_id = ?
      WHERE id = ?
    `, [telegramUserId, accountId]);

    logger.info('Account telegram_user_id updated', { accountId, telegramUserId });
  } catch (error) {
    logger.error('Failed to update telegram_user_id', { error, accountId });
    throw error;
  }
}

/**
 * Delete account
 */
export async function deleteAccount(accountId: number): Promise<void> {
  try {
    await dbRun(`DELETE FROM telegram_accounts WHERE id = ?`, [accountId]);
    logger.info('Account deleted', { accountId });
  } catch (error) {
    logger.error('Failed to delete account', { error, accountId });
    throw error;
  }
}

/**
 * Get account-channel status
 */
export async function getAccountChannelStatus(
  accountId: number,
  channelId: string
): Promise<AccountChannelStatus | null> {
  try {
    const row = await dbGet(`
      SELECT * FROM account_channels
      WHERE account_id = ? AND channel_id = ?
    `, [accountId, channelId]) as any;

    return row ? mapRowToChannelStatus(row) : null;
  } catch (error) {
    logger.error('Failed to get account channel status', { error, accountId, channelId });
    throw error;
  }
}

/**
 * Update account-channel status
 */
export async function updateAccountChannelStatus(
  accountId: number,
  channelId: string,
  joinStatus: 'joined' | 'pending' | 'failed' | 'left',
  errorMessage?: string
): Promise<void> {
  try {
    await dbRun(`
      INSERT INTO account_channels (account_id, channel_id, join_status, joined_at, join_attempts, last_join_attempt, last_error)
      VALUES (?, ?, ?,
        CASE WHEN ? = 'joined' THEN CURRENT_TIMESTAMP ELSE NULL END,
        1,
        CURRENT_TIMESTAMP,
        ?
      )
      ON CONFLICT(account_id, channel_id) DO UPDATE SET
        join_status = excluded.join_status,
        joined_at = CASE WHEN excluded.join_status = 'joined' THEN CURRENT_TIMESTAMP ELSE joined_at END,
        join_attempts = join_attempts + 1,
        last_join_attempt = CURRENT_TIMESTAMP,
        last_error = excluded.last_error
    `, [accountId, channelId, joinStatus, joinStatus, errorMessage || null]);

    logger.debug('Account channel status updated', { accountId, channelId, joinStatus });
  } catch (error) {
    logger.error('Failed to update account channel status', { error, accountId, channelId });
    throw error;
  }
}

/**
 * Get all channels for an account
 */
export async function getAccountChannels(accountId: number): Promise<AccountChannelStatus[]> {
  try {
    const rows = await dbAll(`
      SELECT * FROM account_channels
      WHERE account_id = ?
      ORDER BY id DESC
    `, [accountId]) as any[];

    return rows.map(mapRowToChannelStatus);
  } catch (error) {
    logger.error('Failed to get account channels', { error, accountId });
    throw error;
  }
}

/**
 * Get count of joined channels for an account
 */
export async function getJoinedChannelCount(accountId: number): Promise<number> {
  try {
    const result = await dbGet(`
      SELECT COUNT(*) as count FROM account_channels
      WHERE account_id = ? AND join_status = 'joined'
    `, [accountId]) as { count: number } | undefined;
    return result?.count ?? 0;
  } catch (error) {
    logger.error('Failed to get joined channel count', { error, accountId });
    return 0;
  }
}

/**
 * Permanent error patterns - channels with these errors should not be retried
 */
export const PERMANENT_JOIN_ERRORS = [
  'INVITE_HASH_EXPIRED',
  'INVITE_HASH_INVALID',
  'INVITE_REQUEST_SENT',  // Needs admin approval
  'CHANNEL_PRIVATE',
  'USER_BANNED_IN_CHANNEL',
  'CHAT_ADMIN_REQUIRED',
  'CHANNELS_TOO_MUCH',  // Account has joined too many channels
  'USER_CHANNELS_TOO_MUCH',
];

/**
 * Check if an error message indicates a permanent failure
 */
export function isPermanentJoinError(errorMessage: string | null | undefined): boolean {
  if (!errorMessage) return false;
  return PERMANENT_JOIN_ERRORS.some(pattern => errorMessage.includes(pattern));
}

/**
 * Check if a channel has a permanent error (across any account)
 * Returns the error message if found, null otherwise
 */
export async function getChannelPermanentError(channelId: string): Promise<string | null> {
  try {
    const row = await dbGet(`
      SELECT last_error FROM account_channels
      WHERE channel_id = ? AND join_status = 'failed' AND last_error IS NOT NULL
      LIMIT 1
    `, [channelId]) as { last_error: string } | undefined;

    if (row && isPermanentJoinError(row.last_error)) {
      return row.last_error;
    }
    return null;
  } catch (error) {
    logger.error('Failed to check channel permanent error', { error, channelId });
    return null;
  }
}

/**
 * Map database row to TelegramAccount
 */
function mapRowToAccount(row: any): TelegramAccount {
  return {
    id: row.id,
    uuid: row.uuid,
    accountName: row.account_name,
    phoneNumber: row.phone_number,
    telegramUserId: row.telegram_user_id || undefined,
    sessionString: row.session_string,
    apiId: row.api_id,
    apiHash: row.api_hash,
    isActive: row.is_active === 1,
    isConnected: row.is_connected === 1,
    lastConnectedAt: row.last_connected_at ? new Date(row.last_connected_at) : undefined,
    lastDisconnectReason: row.last_disconnect_reason,
    messagesProcessed: row.messages_processed,
    addedAt: new Date(row.added_at),
    addedBy: row.added_by
  };
}

/**
 * Map database row to AccountChannelStatus
 */
function mapRowToChannelStatus(row: any): AccountChannelStatus {
  return {
    id: row.id,
    accountId: row.account_id,
    channelId: row.channel_id,
    joinStatus: row.join_status,
    joinedAt: row.joined_at ? new Date(row.joined_at) : undefined,
    joinAttempts: row.join_attempts,
    lastJoinAttempt: row.last_join_attempt ? new Date(row.last_join_attempt) : undefined,
    lastError: row.last_error
  };
}
