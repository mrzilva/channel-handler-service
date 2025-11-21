/**
 * Migration: Add is_template column to tasks table
 * Allows tasks to be created as drafts before being confirmed
 */

import { Migration } from '../migrationRunner';

const migration: Migration = {
  version: '006',
  name: 'add_task_template',

  up: async (db) => {
    return new Promise((resolve, reject) => {
      // Add is_template column (0 = real task, 1 = template/draft)
      db.run(`
        ALTER TABLE tasks ADD COLUMN is_template INTEGER DEFAULT 0
      `, (err) => {
        if (err) {
          reject(err);
        } else {
          // Create index for fast template lookups
          db.run(`CREATE INDEX idx_tasks_template ON tasks(user_id, is_template)`, (err) => {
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
    return new Promise((resolve, reject) => {
      // SQLite doesn't support DROP COLUMN directly, so we'd need to recreate the table
      // For simplicity, just drop the index
      db.run(`DROP INDEX IF EXISTS idx_tasks_template`, (err) => {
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
