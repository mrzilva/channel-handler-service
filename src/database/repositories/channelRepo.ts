/**
 * Channel Repository
 * Database operations for global channel list (admin-managed)
 */

import { getDatabase } from '../init';
import { Channel } from '../../types/interfaces';
import logger from '../../utils/logger';

/**
 * Add a channel to the global list (admin operation)
 */
async function addChannel(
  channelId: string,
  inviteLink: string,
  displayName: string,
  promoted: boolean,
  description?: string,
  addedBy: string = 'admin'
): Promise<void> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();
    const now = Date.now();

    db.run(`
      INSERT INTO channels (channel_id, invite_link, display_name, description, is_active, promoted, added_at, added_by)
      VALUES (?, ?, ?, ?, 1, ?, ?, ?)
      ON CONFLICT(channel_id) DO UPDATE SET
        invite_link = excluded.invite_link,
        display_name = excluded.display_name,
        description = excluded.description,
        is_active = 1,
        promoted = excluded.promoted
    `, [channelId, inviteLink, displayName, description || null, promoted ? 1 : 0, now, addedBy], (err) => {
      if (err) {
        logger.error('Failed to add channel', err);
        reject(err);
      } else {
        logger.info('Channel added to global list', { channelId, displayName });
        resolve();
      }
    });
  });
}

/**
 * Get all active channels (for display to users)
 */
async function getAllChannels(includeInactive = false): Promise<Channel[]> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    const sql = includeInactive
      ? 'SELECT * FROM channels ORDER BY display_name'
      : 'SELECT * FROM channels WHERE is_active = 1 ORDER BY display_name';

    type ChannelRow = {
      channel_id: string;
      invite_link: string;
      display_name: string;
      description: string | null;
      is_active: number;
      added_at?: number;
      promoted?: number;
    };

    db.all(sql, [], (err, rows: ChannelRow[]) => {
      if (err) {
        logger.error('Failed to get channels', err);
        reject(err);
      } else {
        const channels = rows.map(row => ({
          channelId: row.channel_id,
          inviteLink: row.invite_link,
          displayName: row.display_name,
          description: row.description || undefined,
          isActive: row.is_active === 1,
          addedAt: row.added_at ? new Date(row.added_at) : undefined,
          promoted: row.promoted === 1
        }));
        resolve(channels);
      }
    });
  });
}

/**
 * Get a specific channel by ID
 */
async function getChannel(channelId: string): Promise<Channel | null> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    type ChannelRow = {
      channel_id: string;
      invite_link: string;
      display_name: string;
      description: string | null;
      is_active: number;
      added_at?: number;
      promoted?: number;
    };

    db.get('SELECT * FROM channels WHERE channel_id = ?', [channelId], (err, row: ChannelRow | undefined) => {
      if (err) {
        logger.error('Failed to get channel', err);
        reject(err);
      } else if (!row) {
        resolve(null);
      } else {
        resolve({
          channelId: row.channel_id,
          inviteLink: row.invite_link,
          displayName: row.display_name,
          description: row.description || undefined,
          isActive: row.is_active === 1,
          addedAt: row.added_at ? new Date(row.added_at) : undefined,
          promoted: row.promoted === 1
        });
      }
    });
  });
}

/**
 * Update channel active status
 */
async function toggleChannelStatus(channelId: string, isActive: boolean): Promise<void> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    db.run(`
      UPDATE channels
      SET is_active = ?
      WHERE channel_id = ?
    `, [isActive ? 1 : 0, channelId], (err) => {
      if (err) {
        logger.error('Failed to toggle channel status', err);
        reject(err);
      } else {
        logger.info('Channel status toggled', { channelId, isActive });
        resolve();
      }
    });
  });
}

/**
 * Remove a channel from the global list (soft delete)
 */
async function removeChannel(channelId: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    db.run(`
      UPDATE channels
      SET is_active = 0
      WHERE channel_id = ?
    `, [channelId], (err) => {
      if (err) {
        logger.error('Failed to remove channel', err);
        reject(err);
      } else {
        logger.info('Channel removed (soft delete)', { channelId });
        resolve();
      }
    });
  });
}

/**
 * Get channels with pagination
 */
async function getChannelsPaginated(
  page: number = 1,
  limit: number = 10,
  includeInactive = false
): Promise<{ channels: Channel[]; total: number; page: number; totalPages: number }> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();
    const offset = (page - 1) * limit;

    // Get total count
    const countSql = includeInactive
      ? 'SELECT COUNT(*) as total FROM channels'
      : 'SELECT COUNT(*) as total FROM channels WHERE is_active = 1';

    type CountRow = { total: number };

    db.get(countSql, [], (err, countRow: CountRow | undefined) => {
      if (err) {
        logger.error('Failed to count channels', err);
        reject(err);
        return;
      }

      const total = countRow?.total || 0;
      const totalPages = Math.ceil(total / limit);

      // Get paginated channels - promoted first, then alphabetically
      const sql = includeInactive
        ? 'SELECT * FROM channels ORDER BY promoted DESC, display_name ASC LIMIT ? OFFSET ?'
        : 'SELECT * FROM channels WHERE is_active = 1 ORDER BY promoted DESC, display_name ASC LIMIT ? OFFSET ?';

      type ChannelRow = {
        channel_id: string;
        invite_link: string;
        display_name: string;
        description: string | null;
        is_active: number;
        added_at?: number;
        promoted?: number;
      };

      db.all(sql, [limit, offset], (err, rows: ChannelRow[]) => {
        if (err) {
          logger.error('Failed to get paginated channels', err);
          reject(err);
        } else {
          const channels = rows.map(row => ({
            channelId: row.channel_id,
            inviteLink: row.invite_link,
            displayName: row.display_name,
            description: row.description || undefined,
            isActive: row.is_active === 1,
            addedAt: row.added_at ? new Date(row.added_at) : undefined,
            promoted: row.promoted === 1
          }));

          resolve({
            channels,
            total,
            page,
            totalPages
          });
        }
      });
    });
  });
}

/**
 * Get channel statistics (subscriber count)
 */
async function getChannelStats(channelId: string): Promise<{ subscriberCount: number; taskCount: number }> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    // Count how many tasks include this channel
    type TaskCountRow = { task_count: number };

    db.get(`
      SELECT COUNT(DISTINCT task_id) as task_count
      FROM task_channels
      WHERE channel_id = ? AND is_active = 1
    `, [channelId], (err, row: TaskCountRow | undefined) => {
      if (err) {
        logger.error('Failed to get channel stats', err);
        reject(err);
      } else {
        // Also count unique users (through tasks)
        type UserCountRow = { subscriber_count: number };

        db.get(`
          SELECT COUNT(DISTINCT t.user_id) as subscriber_count
          FROM task_channels tc
          JOIN tasks t ON tc.task_id = t.id
          WHERE tc.channel_id = ? AND tc.is_active = 1 AND t.is_active = 1
        `, [channelId], (err, userRow: UserCountRow | undefined) => {
          if (err) {
            logger.error('Failed to get channel subscriber count', err);
            reject(err);
          } else {
            resolve({
              taskCount: row?.task_count || 0,
              subscriberCount: userRow?.subscriber_count || 0
            });
          }
        });
      }
    });
  });
}

// Export as object for consistent access
export const channelRepo = {
  addChannel,
  getAllChannels,
  getChannel,
  toggleChannelStatus,
  removeChannel,
  getChannelsPaginated,
  getChannelStats
};