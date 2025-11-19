/**
 * Migration: Create task_executions table
 * Version: 004
 */

import { Migration } from '../migrationRunner';

const migration: Migration = {
  version: '004',
  name: 'create_task_executions',

  /**
   * Create task_executions table and indexes
   */
  up: async (db) => {
    return new Promise((resolve, reject) => {
      db.serialize(() => {
        // Create table
        db.run(`
          CREATE TABLE task_executions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            task_id INTEGER NOT NULL,
            user_id TEXT NOT NULL,
            channel_id TEXT NOT NULL,
            channel_name TEXT,
            token_address TEXT NOT NULL,
            token_symbol TEXT,
            transaction_sign TEXT,
            amount REAL,
            status TEXT CHECK(status IN ('pending', 'success', 'failed')),
            execution_reason TEXT,
            error_message TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            processed_at DATETIME,

            -- Foreign key to tasks table
            FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
          )
        `, (err) => {
          if (err) {
            reject(err);
            return;
          }

          // Create indexes
          db.run('CREATE INDEX idx_task_exec_task_id ON task_executions(task_id)', (err) => {
            if (err) reject(err);
          });

          db.run('CREATE INDEX idx_task_exec_user_id ON task_executions(user_id)', (err) => {
            if (err) reject(err);
          });

          db.run('CREATE INDEX idx_task_exec_channel_id ON task_executions(channel_id)', (err) => {
            if (err) reject(err);
          });

          db.run('CREATE INDEX idx_task_exec_token ON task_executions(token_address)', (err) => {
            if (err) reject(err);
          });

          db.run('CREATE INDEX idx_task_exec_status ON task_executions(status)', (err) => {
            if (err) reject(err);
          });

          db.run('CREATE INDEX idx_task_exec_created ON task_executions(created_at)', (err) => {
            if (err) reject(err);
            else resolve();
          });
        });
      });
    });
  },

  /**
   * Drop task_executions table
   */
  down: async (db) => {
    return new Promise((resolve, reject) => {
      db.run('DROP TABLE IF EXISTS task_executions', (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }
};

export default migration;