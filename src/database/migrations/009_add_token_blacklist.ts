/**
 * Migration: Add token blacklist table
 * Allows users to blacklist specific tokens per task to prevent buying them
 */

import { Migration } from '../migrationRunner';

const migration: Migration = {
  version: '009',
  name: 'add_token_blacklist',

  up: async (db) => {
    return new Promise((resolve, reject) => {
      db.run(`
        CREATE TABLE IF NOT EXISTS task_token_blacklist (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          task_id INTEGER NOT NULL,
          token_address TEXT NOT NULL,
          reason TEXT,
          added_by TEXT,
          added_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(task_id, token_address),
          FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
        )
      `, (err) => {
        if (err) {
          reject(err);
        } else {
          // Create composite index for hot path lookup
          db.run(`
            CREATE INDEX idx_blacklist_lookup ON task_token_blacklist(task_id, token_address)
          `, (err) => {
            if (err) {
              reject(err);
            } else {
              // Create single column index for listing operations
              db.run(`
                CREATE INDEX idx_blacklist_task_id ON task_token_blacklist(task_id)
              `, (err) => {
                if (err) {
                  reject(err);
                } else {
                  resolve();
                }
              });
            }
          });
        }
      });
    });
  },

  down: async (db) => {
    return new Promise((resolve, reject) => {
      db.run(`DROP TABLE IF EXISTS task_token_blacklist`, (err) => {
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
