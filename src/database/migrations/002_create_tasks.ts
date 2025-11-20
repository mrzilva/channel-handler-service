/**
 * Migration: Create tasks table
 * User tasks for monitoring channels with custom settings
 */

import { Migration } from '../migrationRunner';

const migration: Migration = {
  version: '002',
  name: 'create_tasks',

  up: async (db) => {
    return new Promise((resolve, reject) => {
      db.run(`
        CREATE TABLE IF NOT EXISTS tasks (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          uuid TEXT UNIQUE NOT NULL,         -- Public UUID for API access
          user_id TEXT NOT NULL,
          task_name TEXT NOT NULL,
          is_active INTEGER DEFAULT 1,

          -- Task-wide settings (can be overridden per channel if needed)
          autobuy_amount REAL DEFAULT 0.1,
          max_mcap REAL,
          min_mcap REAL,
          max_lp REAL,
          min_lp REAL,
          slippage REAL DEFAULT 15,
          priority_fee REAL DEFAULT 0.001,
          anti_duplicate INTEGER DEFAULT 1,
          max_buys_per_token INTEGER DEFAULT 1,

          -- Timestamps
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `, (err) => {
        if (err) {
          reject(err);
        } else {
          // Create indexes for performance
          db.run(`CREATE INDEX idx_tasks_user_id ON tasks(user_id)`, (err) => {
            if (err) {
              reject(err);
            } else {
              db.run(`CREATE INDEX idx_tasks_active ON tasks(is_active)`, (err) => {
                if (err) {
                  reject(err);
                } else {
                  // Add index for UUID lookups
                  db.run(`CREATE INDEX idx_tasks_uuid ON tasks(uuid)`, (err) => {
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
        }
      });
    });
  },

  down: async (db) => {
    return new Promise((resolve, reject) => {
      db.run(`DROP TABLE IF EXISTS tasks`, (err) => {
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