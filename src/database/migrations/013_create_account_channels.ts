/**
 * Migration: Create account_channels table
 * Tracks which accounts have joined which channels
 */

import { Migration } from '../migrationRunner';

const migration: Migration = {
  version: '013',
  name: 'create_account_channels',

  up: async (db) => {
    return new Promise((resolve, reject) => {
      // Create account_channels table
      db.run(`
        CREATE TABLE IF NOT EXISTS account_channels (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          account_id INTEGER NOT NULL,
          channel_id TEXT NOT NULL,
          join_status TEXT CHECK(join_status IN ('joined', 'pending', 'failed', 'left')) DEFAULT 'pending',
          joined_at DATETIME,
          join_attempts INTEGER DEFAULT 0,
          last_join_attempt DATETIME,
          last_error TEXT,
          UNIQUE(account_id, channel_id),
          FOREIGN KEY (account_id) REFERENCES telegram_accounts(id) ON DELETE CASCADE
        )
      `, (err) => {
        if (err) {
          reject(err);
          return;
        }

        // Create index for account+status lookups
        db.run(`
          CREATE INDEX IF NOT EXISTS idx_account_channels_status
          ON account_channels(account_id, join_status)
        `, (err) => {
          if (err) {
            reject(err);
            return;
          }

          // Create index for channel+status lookups (reverse direction)
          db.run(`
            CREATE INDEX IF NOT EXISTS idx_channel_accounts
            ON account_channels(channel_id, join_status)
          `, (err) => {
            if (err) {
              reject(err);
            } else {
              resolve();
            }
          });
        });
      });
    });
  },

  down: async (db) => {
    return new Promise((resolve, reject) => {
      db.run(`DROP TABLE IF EXISTS account_channels`, (err) => {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      });
    });
  }
};

export default migration;
