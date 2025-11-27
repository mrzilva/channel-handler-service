/**
 * Migration: Add first_buy_only column to tasks table
 * Allows tasks to skip tokens after any execution attempt (not just successful ones)
 */

import { Migration } from '../migrationRunner';

const migration: Migration = {
  version: '007',
  name: 'add_first_buy_only',

  up: async (db) => {
    return new Promise((resolve, reject) => {
      // Add first_buy_only column (0 = disabled, 1 = enabled)
      db.run(`
        ALTER TABLE tasks ADD COLUMN first_buy_only INTEGER DEFAULT 0
      `, (err) => {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      });
    });
  },

  down: async (db) => {
    return new Promise((resolve, reject) => {
      // SQLite doesn't support DROP COLUMN directly
      // For rollback, we'd need to recreate the table without the column
      // This is left as a placeholder
      resolve();
    });
  }
};

export default migration;