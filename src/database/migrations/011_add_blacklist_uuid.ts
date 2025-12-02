/**
 * Migration: Add UUID to blacklist entries
 * Enables compact identifiers for Telegram button compatibility (addresses are 44 chars, buttons limited to 64)
 */

import { Migration } from '../migrationRunner';

const migration: Migration = {
  version: '011',
  name: 'add_blacklist_uuid',

  up: async (db) => {
    return new Promise((resolve, reject) => {
      // Add uuid column with a default value (SQLite doesn't support generating UUIDs natively)
      // We'll use a placeholder and update it, but since table is empty, this is just for schema
      db.run(`
        ALTER TABLE task_token_blacklist ADD COLUMN uuid TEXT NOT NULL DEFAULT ''
      `, (err) => {
        if (err) {
          reject(err);
        } else {
          // Create unique index on uuid for fast lookups
          db.run(`
            CREATE UNIQUE INDEX idx_blacklist_uuid ON task_token_blacklist(uuid)
          `, (err) => {
            if (err) {
              reject(err);
            } else {
              resolve();
            }
          });
        }
      });
    });
  },

  down: async (db) => {
    // SQLite doesn't support DROP COLUMN directly
    // Would require table recreation, leaving as placeholder
    return new Promise((resolve) => {
      resolve();
    });
  }
};

export default migration;
