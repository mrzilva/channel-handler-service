/**
 * Migration: Create task_channels junction table
 * Links tasks to channels (many-to-many relationship)
 */

import { Migration } from '../migrationRunner';

const migration: Migration = {
  version: '003',
  name: 'create_task_channels',

  up: async (db) => {
    return new Promise((resolve, reject) => {
      db.run(`
        CREATE TABLE IF NOT EXISTS task_channels (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          task_id INTEGER NOT NULL,
          channel_id TEXT NOT NULL,

          -- Channel can be enabled/disabled within a task
          is_active INTEGER DEFAULT 1,

          -- Timestamps
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,

          -- Foreign key constraints
          FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
          FOREIGN KEY (channel_id) REFERENCES channels(channel_id),

          -- Ensure unique combination of task and channel
          UNIQUE(task_id, channel_id)
        )
      `, (err) => {
        if (err) {
          reject(err);
        } else {
          // Create indexes for fast lookups
          db.run(`CREATE INDEX idx_task_channels_task ON task_channels(task_id)`, (err) => {
            if (err) {
              reject(err);
            } else {
              db.run(`CREATE INDEX idx_task_channels_channel ON task_channels(channel_id)`, (err) => {
                if (err) {
                  reject(err);
                } else {
                  db.run(`CREATE INDEX idx_task_channels_active ON task_channels(is_active)`, (err) => {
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
      db.run(`DROP TABLE IF EXISTS task_channels`, (err) => {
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