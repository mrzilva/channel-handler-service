/**
 * Database Migration Runner
 * Manages database migrations with version tracking
 */

import sqlite3 from 'sqlite3';
import fs from 'fs';
import path from 'path';
import logger from '../utils/logger';

/**
 * Migration interface
 */
export interface Migration {
  version: string;
  name: string;
  up: (db: sqlite3.Database) => Promise<void>;
  down?: (db: sqlite3.Database) => Promise<void>;
}

/**
 * Run a single SQL statement
 */
function runSQL(db: sqlite3.Database, sql: string): Promise<void> {
  return new Promise((resolve, reject) => {
    db.run(sql, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

/**
 * Get current migration version from database
 */
function getCurrentVersion(db: sqlite3.Database): Promise<string | null> {
  return new Promise((resolve, reject) => {
    db.get(
      'SELECT version FROM migrations ORDER BY version DESC LIMIT 1',
      (err, row: any) => {
        if (err) {
          // Table doesn't exist yet
          resolve(null);
        } else {
          resolve(row?.version || null);
        }
      }
    );
  });
}

/**
 * Create migrations tracking table
 */
async function createMigrationsTable(db: sqlite3.Database): Promise<void> {
  const sql = `
    CREATE TABLE IF NOT EXISTS migrations (
      version TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      executed_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `;
  await runSQL(db, sql);
  logger.info('Migrations table created');
}

/**
 * Load all migration files
 */
async function loadMigrations(): Promise<Migration[]> {
  const migrationsDir = path.join(__dirname, 'migrations');
  const files = fs.readdirSync(migrationsDir)
    .filter(f => f.endsWith('.js') && !f.endsWith('.d.ts'))
    .sort(); // Ensure sequential order

  const migrations: Migration[] = [];

  for (const file of files) {
    const migrationPath = path.join(migrationsDir, file);
    const migration = await import(migrationPath);
    migrations.push(migration.default || migration);
  }

  return migrations;
}

/**
 * Record migration as executed
 */
async function recordMigration(
  db: sqlite3.Database,
  version: string,
  name: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    db.run(
      'INSERT INTO migrations (version, name) VALUES (?, ?)',
      [version, name],
      (err) => {
        if (err) reject(err);
        else resolve();
      }
    );
  });
}

/**
 * Run pending migrations
 */
export async function runMigrations(db: sqlite3.Database): Promise<void> {
  try {
    logger.info('Starting database migrations');

    // Create migrations table if it doesn't exist
    await createMigrationsTable(db);

    // Get current version
    const currentVersion = await getCurrentVersion(db);
    logger.info(`Current database version: ${currentVersion || 'none'}`);

    // Load all migrations
    const migrations = await loadMigrations();
    logger.info(`Found ${migrations.length} migration files`);

    // Filter pending migrations
    const pendingMigrations = currentVersion
      ? migrations.filter(m => m.version > currentVersion)
      : migrations;

    if (pendingMigrations.length === 0) {
      logger.info('Database is up to date');
      return;
    }

    logger.info(`Running ${pendingMigrations.length} pending migrations`);

    // Run migrations in order
    for (const migration of pendingMigrations) {
      logger.info(`Running migration ${migration.version}: ${migration.name}`);

      try {
        // Run migration
        await migration.up(db);

        // Record migration
        await recordMigration(db, migration.version, migration.name);

        logger.info(`Migration ${migration.version} completed successfully`);
      } catch (error) {
        logger.error(`Migration ${migration.version} failed`, error);
        throw new Error(`Migration ${migration.version} failed: ${error}`);
      }
    }

    logger.info('All migrations completed successfully');
  } catch (error) {
    logger.error('Migration runner failed', error);
    throw error;
  }
}

/**
 * Rollback last migration (optional)
 */
export async function rollbackMigration(db: sqlite3.Database): Promise<void> {
  const currentVersion = await getCurrentVersion(db);
  if (!currentVersion) {
    logger.info('No migrations to rollback');
    return;
  }

  const migrations = await loadMigrations();
  const migration = migrations.find(m => m.version === currentVersion);

  if (!migration) {
    throw new Error(`Migration ${currentVersion} not found`);
  }

  if (!migration.down) {
    throw new Error(`Migration ${currentVersion} does not support rollback`);
  }

  logger.info(`Rolling back migration ${migration.version}: ${migration.name}`);

  // Run rollback
  await migration.down(db);

  // Remove migration record
  await runSQL(db, `DELETE FROM migrations WHERE version = '${migration.version}'`);

  logger.info(`Migration ${migration.version} rolled back successfully`);
}