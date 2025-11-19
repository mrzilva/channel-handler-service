/**
 * Migration: Create channels table
 * This table stores the public list of channels that admin manages
 * Users can subscribe to channels from this list
 */

import { Migration } from '../migrationRunner';

const migration: Migration = {
  version: '001',
  name: 'create_channels',

  up: async (db) => {
    // Create channels table - public list managed by admin
    await db.exec(`
      CREATE TABLE IF NOT EXISTS channels (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        channel_id TEXT UNIQUE NOT NULL,      -- Telegram channel ID
        invite_link TEXT NOT NULL,            -- @username or https://t.me/+xxx
        display_name TEXT NOT NULL,           -- Name shown to users
        description TEXT,                     -- Optional description
        is_active INTEGER DEFAULT 1,          -- Admin can enable/disable
        added_at INTEGER NOT NULL,            -- Unix timestamp
        added_by TEXT,                        -- Admin who added it
        promoted INTEGER DEFAULT 0              -- Whether channel is promoted it is 1
      );

      -- Index for quick active channel lookups
      CREATE INDEX IF NOT EXISTS idx_channels_active ON channels(is_active);

      -- Index for channel_id lookups
      CREATE INDEX IF NOT EXISTS idx_channels_channel_id ON channels(channel_id);
    `);
  },

  down: async (db) => {
    // Drop indexes
    await db.exec(`
      DROP INDEX IF EXISTS idx_channels_channel_id;
      DROP INDEX IF EXISTS idx_channels_active;
    `);

    // Drop table
    await db.exec(`DROP TABLE IF EXISTS channels;`);
  }
};

export default migration;