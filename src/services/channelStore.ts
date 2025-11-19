/**
 * Channel Store Service
 * In-memory store for fast channel lookups during message processing
 */

import { getDatabase } from '../database/init';
import logger from '../utils/logger';

// Internal type for database row representation
type ChannelDbRow = {
  id: number;
  channelId: string;
  inviteLink: string;
  displayName: string;
  description: string | null;
  isActive: boolean;
  addedAt: number;
  addedBy: string | null;
  promoted: boolean;
};

class ChannelStore {
  private channels: Map<string, ChannelDbRow> = new Map();

  /**
   * Load all active channels from database
   * Called on startup and after admin changes
   */
  async loadFromDatabase(): Promise<void> {
    try {
      const db = getDatabase();
      type RawChannelRow = {
        id: number;
        channelId: string;
        inviteLink: string;
        displayName: string;
        description: string | null;
        isActive: number;
        addedAt: number;
        addedBy: string | null;
        promoted: number;
      };

      const rows = await db.all(`
        SELECT
          id,
          channel_id as channelId,
          invite_link as inviteLink,
          display_name as displayName,
          description,
          is_active as isActive,
          added_at as addedAt,
          added_by as addedBy,
          promoted
        FROM channels
        WHERE is_active = 1
      `) as unknown as RawChannelRow[];

      // Convert promoted and isActive from integer to boolean
      const channels = rows.map(row => ({
        ...row,
        isActive: row.isActive === 1,
        promoted: row.promoted === 1
      }));

      this.channels.clear();
      for (const channel of channels) {
        this.channels.set(channel.channelId, channel);
      }

      logger.info(`Loaded ${this.channels.size} active channels to memory`);
    } catch (error) {
      logger.error('Failed to load channels from database', error);
      throw error;
    }
  }

  /**
   * Add or update a channel in memory
   */
  async addChannel(channel: ChannelDbRow): Promise<void> {
    this.channels.set(channel.channelId, channel);
    logger.info(`Added channel ${channel.channelId} to store`);
  }

  /**
   * Remove a channel from memory
   */
  removeChannel(channelId: string): void {
    this.channels.delete(channelId);
    logger.info(`Removed channel ${channelId} from store`);
  }

  /**
   * Check if we monitor this channel
   */
  isMonitored(channelId: string): boolean {
    return this.channels.has(channelId);
  }

  /**
   * Get all channels for user selection
   */
  getAllChannels(): ChannelDbRow[] {
    return Array.from(this.channels.values());
  }

  /**
   * Get specific channel info
   */
  getChannel(channelId: string): ChannelDbRow | null {
    return this.channels.get(channelId) || null;
  }

  /**
   * Get count of channels
   */
  size(): number {
    return this.channels.size;
  }
}

// Singleton instance
export const channelStore = new ChannelStore();