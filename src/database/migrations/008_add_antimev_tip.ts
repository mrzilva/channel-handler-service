/**
 * Migration: Add antimev_tip column to tasks table
 * Allows tasks to set anti-MEV tip for transactions
 */

import { Migration } from '../migrationRunner';

const migration: Migration = {
  version: '008',
  name: 'add_antimev_tip',

  up: async (db) => {
    return new Promise((resolve, reject) => {
      // Add antimev_tip column (default 0 = no anti-MEV tip)
      db.run(`
        ALTER TABLE tasks ADD COLUMN antimev_tip REAL DEFAULT 0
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