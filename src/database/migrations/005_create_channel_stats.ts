/**
 * Migration: Create channel_stats table
 * Version: 003
 */

import { Migration } from '../migrationRunner';

const migration: Migration = {
  version: '003',
  name: 'create_channel_stats',

  /**
   * Create channel_stats table for tracking channel metrics
   */
  up: async (db) => {
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        // Create table
        db.run(`
          CREATE TABLE channel_stats (
            channel_id TEXT PRIMARY KEY,
            total_subscribers INTEGER DEFAULT 0,
            messages_processed INTEGER DEFAULT 0,
            tokens_detected INTEGER DEFAULT 0,
            successful_buys INTEGER DEFAULT 0,
            failed_buys INTEGER DEFAULT 0,
            last_message_at DATETIME,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
          )
        `, (err) => {
          if (err) {
            reject(err);
            return;
          }

          // Create trigger to update updated_at timestamp
          db.run(`
            CREATE TRIGGER update_channel_stats_timestamp
            AFTER UPDATE ON channel_stats
            FOR EACH ROW
            BEGIN
              UPDATE channel_stats SET updated_at = CURRENT_TIMESTAMP
              WHERE channel_id = NEW.channel_id;
            END
          `, (err) => {
            if (err) reject(err);
            else resolve();
          });
        });
      });
    });
  },

  /**
   * Drop channel_stats table and trigger
   */
  down: async (db) => {
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        db.run('DROP TRIGGER IF EXISTS update_channel_stats_timestamp', (err) => {
          if (err) reject(err);
        });

        db.run('DROP TABLE IF EXISTS channel_stats', (err) => {
          if (err) reject(err);
          else resolve();
        });
      });
    });
  }
};

export default migration;