/**
 * Task Repository
 * Database operations for user tasks and task-channel relationships
 */

import { randomUUID } from 'crypto';
import { getDatabase } from '../init';
import { TaskWithChannels, TaskSettings } from '../../types/interfaces';
import logger from '../../utils/logger';

/**
 * Create a new task for a user
 */
export async function createTask(
  userId: string,
  taskName: string,
  settings: TaskSettings,
  channelIds: string[] = []
): Promise<string> {  // Return UUID instead of number
  return new Promise((resolve, reject) => {
    const db = getDatabase();
    const uuid = randomUUID();  // Generate UUID for new task

    db.serialize(() => {
      // Insert task with UUID
      db.run(`
        INSERT INTO tasks (
          uuid, user_id, task_name, is_active,
          autobuy_amount, max_mcap, min_mcap, max_lp, min_lp,
          slippage, priority_fee, antimev_tip, use_antimev, anti_duplicate, first_buy_only, max_buys_per_token
        ) VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        uuid,  // Add UUID as first parameter
        userId,
        taskName,
        settings.autobuyAmount,
        settings.maxMcap || null,
        settings.minMcap || null,
        settings.maxLp || null,
        settings.minLp || null,
        settings.slippage,
        settings.priorityFee || 0.001,
        settings.antimevTip || 0.001,
        settings.useAntiMev === true ? 1 : 0,  // Default false
        settings.antiDuplicate ? 1 : 0,
        settings.firstBuyOnly ? 1 : 0,
        settings.maxBuysPerToken || 0
      ], function (err) {
        if (err) {
          logger.error('Failed to create task', err);
          reject(err);
          return;
        }

        const taskId = this.lastID;  // Keep internal ID for relations

        // If channels provided, add them to task
        if (channelIds.length > 0) {
          const values = channelIds.map(channelId => `(${taskId}, '${channelId}', 1)`).join(',');

          db.run(`
            INSERT INTO task_channels (task_id, channel_id, is_active)
            VALUES ${values}
          `, (err) => {
            if (err) {
              logger.error('Failed to add channels to task', err);
              // Rollback by deleting the task
              db.run('DELETE FROM tasks WHERE id = ?', [taskId]);
              reject(err);
            } else {
              logger.info(`Task created with ${channelIds.length} channels`, { taskId, uuid, userId });
              resolve(uuid);  // Return UUID instead of taskId
            }
          });
        } else {
          logger.info('Task created without channels', { taskId, uuid, userId });
          resolve(uuid);  // Return UUID instead of taskId
        }
      });
    });
  });
}

/**
 * Get all tasks for a user
 */
export async function getUserTasks(userId: string): Promise<TaskWithChannels[]> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    // Get tasks (exclude templates)
    db.all(`
      SELECT * FROM tasks
      WHERE user_id = ? AND (is_template = 0 OR is_template IS NULL)
      ORDER BY created_at DESC
    `, [userId], (err, taskRows: any[]) => {
      if (err) {
        logger.error('Failed to get user tasks', err);
        reject(err);
        return;
      }

      if (taskRows.length === 0) {
        resolve([]);
        return;
      }

      // Get channels for each task
      const taskIds = taskRows.map(t => t.id);
      const placeholders = taskIds.map(() => '?').join(',');

      db.all(`
        SELECT tc.*, c.display_name, c.description
        FROM task_channels tc
        JOIN channels c ON tc.channel_id = c.channel_id
        WHERE tc.task_id IN (${placeholders})
      `, taskIds, (err, channelRows: any[]) => {
        if (err) {
          logger.error('Failed to get task channels', err);
          reject(err);
          return;
        }

        // Map channels to tasks
        const tasks = taskRows.map(row => {
          const taskChannels = channelRows.filter(c => c.task_id === row.id);

          return {
            id: row.id,
            uuid: row.uuid,
            userId: row.user_id,
            taskName: row.task_name,
            isActive: row.is_active === 1,
            isTemplate: row.is_template === 1,
            settings: {
              autobuyAmount: row.autobuy_amount,
              maxMcap: row.max_mcap,
              minMcap: row.min_mcap,
              maxLp: row.max_lp,
              minLp: row.min_lp,
              slippage: row.slippage,
              priorityFee: row.priority_fee,
              antimevTip: row.antimev_tip || 0,
              useAntiMev: row.use_antimev === 1,
              antiDuplicate: row.anti_duplicate === 1,
              firstBuyOnly: row.first_buy_only === 1,
              maxBuysPerToken: row.max_buys_per_token
            },
            channels: taskChannels.map(c => ({
              taskId: c.task_id,
              channelId: c.channel_id,
              channelDisplayName: c.display_name,
              channelDescription: c.description,
              isActive: c.is_active === 1
            })),
            createdAt: new Date(row.created_at),
            updatedAt: new Date(row.updated_at)
          } as TaskWithChannels;
        });

        resolve(tasks);
      });
    });
  });
}

/**
 * Get a specific task by ID
 *
 * ⚠️ SECURITY WARNING: INTERNAL USE ONLY - NO OWNERSHIP VERIFICATION
 * This function does NOT verify that the task belongs to any specific user.
 * Do NOT expose this function via public API. Use getTaskByUuid() with router verification instead.
 * Only use this function after ownership has been verified elsewhere in the call chain.
 */
export async function getTask(taskId: number): Promise<TaskWithChannels | null> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    db.get(`
      SELECT * FROM tasks WHERE id = ?
    `, [taskId], (err, row: any) => {
      if (err) {
        logger.error('Failed to get task', err);
        reject(err);
        return;
      }

      if (!row) {
        resolve(null);
        return;
      }

      // Get channels for this task
      db.all(`
        SELECT tc.*, c.display_name, c.description
        FROM task_channels tc
        JOIN channels c ON tc.channel_id = c.channel_id
        WHERE tc.task_id = ?
      `, [taskId], (err, channelRows: any[]) => {
        if (err) {
          logger.error('Failed to get task channels', err);
          reject(err);
          return;
        }

        const task: TaskWithChannels = {
          id: row.id,
          uuid: row.uuid,
          userId: row.user_id,
          taskName: row.task_name,
          isActive: row.is_active === 1,
          isTemplate: row.is_template === 1,
          settings: {
            autobuyAmount: row.autobuy_amount,
            maxMcap: row.max_mcap,
            minMcap: row.min_mcap,
            maxLp: row.max_lp,
            minLp: row.min_lp,
            slippage: row.slippage,
            priorityFee: row.priority_fee,
            antimevTip: row.antimev_tip || 0,
            useAntiMev: row.use_antimev === 1,
            antiDuplicate: row.anti_duplicate === 1,
            firstBuyOnly: row.first_buy_only === 1,
            maxBuysPerToken: row.max_buys_per_token
          },
          channels: channelRows.map(c => ({
            taskId: c.task_id,
            channelId: c.channel_id,
            channelDisplayName: c.display_name,
            channelDescription: c.description,
            isActive: c.is_active === 1
          })),
          createdAt: new Date(row.created_at),
          updatedAt: new Date(row.updated_at)
        };

        resolve(task);
      });
    });
  });
}

/**
 * Get a specific task by UUID (for API access)
 */
export async function getTaskByUuid(uuid: string): Promise<TaskWithChannels | null> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    db.get(`
      SELECT * FROM tasks WHERE uuid = ?
    `, [uuid], (err, row: any) => {
      if (err) {
        logger.error('Failed to get task by UUID', err);
        reject(err);
        return;
      }

      if (!row) {
        resolve(null);
        return;
      }

      const taskId = row.id;

      // Get channels for this task
      db.all(`
        SELECT tc.*, c.display_name, c.description
        FROM task_channels tc
        JOIN channels c ON tc.channel_id = c.channel_id
        WHERE tc.task_id = ?
      `, [taskId], (err, channelRows: any[]) => {
        if (err) {
          logger.error('Failed to get task channels', err);
          reject(err);
          return;
        }

        const task: TaskWithChannels = {
          id: row.id,
          uuid: row.uuid,
          userId: row.user_id,
          taskName: row.task_name,
          isActive: row.is_active === 1,
          isTemplate: row.is_template === 1,
          settings: {
            autobuyAmount: row.autobuy_amount,
            maxMcap: row.max_mcap,
            minMcap: row.min_mcap,
            maxLp: row.max_lp,
            minLp: row.min_lp,
            slippage: row.slippage,
            priorityFee: row.priority_fee,
            antimevTip: row.antimev_tip || 0,
            useAntiMev: row.use_antimev === 1,
            antiDuplicate: row.anti_duplicate === 1,
            firstBuyOnly: row.first_buy_only === 1,
            maxBuysPerToken: row.max_buys_per_token
          },
          channels: channelRows.map(c => ({
            taskId: c.task_id,
            channelId: c.channel_id,
            channelDisplayName: c.display_name,
            channelDescription: c.description,
            isActive: c.is_active === 1,
            createdAt: new Date(c.created_at)
          })),
          createdAt: new Date(row.created_at),
          updatedAt: new Date(row.updated_at)
        };

        resolve(task);
      });
    });
  });
}

/**
 * Update task settings
 *
 * ⚠️ SECURITY WARNING: INTERNAL USE ONLY - NO OWNERSHIP VERIFICATION
 * This function does NOT verify that the task belongs to any specific user.
 * Do NOT expose this function via public API. Use updateTaskByUuid() with router verification instead.
 */
export async function updateTask(
  taskId: number,
  updates: Partial<{ taskName: string; isActive: boolean; settings: Partial<TaskSettings> }>
): Promise<void> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    const fields: string[] = [];
    const values: any[] = [];

    if (updates.taskName !== undefined) {
      fields.push('task_name = ?');
      values.push(updates.taskName);
    }

    if (updates.isActive !== undefined) {
      fields.push('is_active = ?');
      values.push(updates.isActive ? 1 : 0);
    }

    if (updates.settings) {
      const s = updates.settings;
      if (s.autobuyAmount !== undefined) {
        fields.push('autobuy_amount = ?');
        values.push(s.autobuyAmount);
      }
      if (s.maxMcap !== undefined) {
        fields.push('max_mcap = ?');
        values.push(s.maxMcap);
      }
      if (s.minMcap !== undefined) {
        fields.push('min_mcap = ?');
        values.push(s.minMcap);
      }
      if (s.maxLp !== undefined) {
        fields.push('max_lp = ?');
        values.push(s.maxLp);
      }
      if (s.minLp !== undefined) {
        fields.push('min_lp = ?');
        values.push(s.minLp);
      }
      if (s.slippage !== undefined) {
        fields.push('slippage = ?');
        values.push(s.slippage);
      }
      if (s.priorityFee !== undefined) {
        fields.push('priority_fee = ?');
        values.push(s.priorityFee);
      }
      if (s.antimevTip !== undefined) {
        fields.push('antimev_tip = ?');
        values.push(s.antimevTip);
      }
      if (s.useAntiMev !== undefined) {
        fields.push('use_antimev = ?');
        values.push(s.useAntiMev ? 1 : 0);
      }
      if (s.antiDuplicate !== undefined) {
        fields.push('anti_duplicate = ?');
        values.push(s.antiDuplicate ? 1 : 0);
      }
      if (s.firstBuyOnly !== undefined) {
        fields.push('first_buy_only = ?');
        values.push(s.firstBuyOnly ? 1 : 0);
      }
      if (s.maxBuysPerToken !== undefined) {
        fields.push('max_buys_per_token = ?');
        values.push(s.maxBuysPerToken);
      }
    }

    if (fields.length === 0) {
      resolve();
      return;
    }

    fields.push('updated_at = CURRENT_TIMESTAMP');
    values.push(taskId);

    const sql = `UPDATE tasks SET ${fields.join(', ')} WHERE id = ?`;

    db.run(sql, values, (err) => {
      if (err) {
        logger.error('Failed to update task', err);
        reject(err);
      } else {
        logger.info('Task updated', { taskId });
        resolve();
      }
    });
  });
}

/**
 * Update task by UUID (for API access)
 */
export async function updateTaskByUuid(
  uuid: string,
  updates: Partial<{ taskName: string; isActive: boolean; settings: Partial<TaskSettings> }>
): Promise<void> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    // First get the internal ID for this UUID
    db.get('SELECT id FROM tasks WHERE uuid = ?', [uuid], (err, row: any) => {
      if (err) {
        logger.error('Failed to find task by UUID', err);
        reject(err);
        return;
      }

      if (!row) {
        reject(new Error('Task not found'));
        return;
      }

      // Use the existing updateTask function with the internal ID
      updateTask(row.id, updates)
        .then(resolve)
        .catch(reject);
    });
  });
}

/**
 * Delete a task
 *
 * ⚠️ SECURITY WARNING: INTERNAL USE ONLY - NO OWNERSHIP VERIFICATION
 * This function does NOT verify that the task belongs to any specific user.
 * Do NOT expose this function via public API. Use deleteTaskByUuid() with router verification instead.
 */
export async function deleteTask(taskId: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    db.run('DELETE FROM tasks WHERE id = ?', [taskId], (err) => {
      if (err) {
        logger.error('Failed to delete task', err);
        reject(err);
      } else {
        logger.info('Task deleted', { taskId });
        resolve();
      }
    });
  });
}

/**
 * Delete a task by UUID (for API access)
 */
export async function deleteTaskByUuid(uuid: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    // First get the internal ID for this UUID
    db.get('SELECT id FROM tasks WHERE uuid = ?', [uuid], (err, row: any) => {
      if (err) {
        logger.error('Failed to find task by UUID', err);
        reject(err);
        return;
      }

      if (!row) {
        reject(new Error('Task not found'));
        return;
      }

      // Use the existing deleteTask function with the internal ID
      deleteTask(row.id)
        .then(resolve)
        .catch(reject);
    });
  });
}

/**
 * Add channels to a task
 *
 * ⚠️ SECURITY WARNING: INTERNAL USE ONLY - NO OWNERSHIP VERIFICATION
 * This function does NOT verify that the task belongs to any specific user.
 * Do NOT expose this function via public API. Use addChannelsToTaskByUuid() with router verification instead.
 */
export async function addChannelsToTask(taskId: number, channelIds: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    if (channelIds.length === 0) {
      resolve();
      return;
    }

    const db = getDatabase();
    const values = channelIds.map(channelId => `(${taskId}, '${channelId}', 1)`).join(',');

    db.run(`
      INSERT OR IGNORE INTO task_channels (task_id, channel_id, is_active)
      VALUES ${values}
    `, (err) => {
      if (err) {
        logger.error('Failed to add channels to task', err);
        reject(err);
      } else {
        logger.info(`Added ${channelIds.length} channels to task`, { taskId });
        resolve();
      }
    });
  });
}

/**
 * Add channels to a task by UUID
 */
export async function addChannelsToTaskByUuid(uuid: string, channelIds: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    // First get the internal ID for this UUID
    db.get('SELECT id FROM tasks WHERE uuid = ?', [uuid], (err, row: any) => {
      if (err) {
        logger.error('Failed to find task by UUID', err);
        reject(err);
        return;
      }

      if (!row) {
        reject(new Error('Task not found'));
        return;
      }

      // Use the existing function with the internal ID
      addChannelsToTask(row.id, channelIds)
        .then(resolve)
        .catch(reject);
    });
  });
}

/**
 * Remove channels from a task
 *
 * ⚠️ SECURITY WARNING: INTERNAL USE ONLY - NO OWNERSHIP VERIFICATION
 * This function does NOT verify that the task belongs to any specific user.
 * Do NOT expose this function via public API. Use removeChannelsFromTaskByUuid() with router verification instead.
 */
export async function removeChannelsFromTask(taskId: number, channelIds: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    if (channelIds.length === 0) {
      resolve();
      return;
    }

    const db = getDatabase();
    const placeholders = channelIds.map(() => '?').join(',');

    db.run(`
      DELETE FROM task_channels
      WHERE task_id = ? AND channel_id IN (${placeholders})
    `, [taskId, ...channelIds], (err) => {
      if (err) {
        logger.error('Failed to remove channels from task', err);
        reject(err);
      } else {
        logger.info(`Removed ${channelIds.length} channels from task`, { taskId });
        resolve();
      }
    });
  });
}

/**
 * Remove channels from a task by UUID
 */
export async function removeChannelsFromTaskByUuid(uuid: string, channelIds: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    // First get the internal ID for this UUID
    db.get('SELECT id FROM tasks WHERE uuid = ?', [uuid], (err, row: any) => {
      if (err) {
        logger.error('Failed to find task by UUID', err);
        reject(err);
        return;
      }

      if (!row) {
        reject(new Error('Task not found'));
        return;
      }

      // Use the existing function with the internal ID
      removeChannelsFromTask(row.id, channelIds)
        .then(resolve)
        .catch(reject);
    });
  });
}

/**
 * Get all active tasks that include a specific channel
 * Critical for message processing
 */
export async function getTasksForChannel(channelId: string): Promise<TaskWithChannels[]> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    // Get all active tasks that include this channel
    db.all(`
      SELECT DISTINCT t.*
      FROM tasks t
      JOIN task_channels tc ON t.id = tc.task_id
      WHERE tc.channel_id = ?
        AND tc.is_active = 1
        AND t.is_active = 1
    `, [channelId], (err, taskRows: any[]) => {
      if (err) {
        logger.error('Failed to get tasks for channel', err);
        reject(err);
        return;
      }

      if (taskRows.length === 0) {
        resolve([]);
        return;
      }

      // Convert to TaskWithChannels format
      // Note: We only need the settings for execution, not all channels
      const tasks = taskRows.map(row => ({
        id: row.id,
        uuid: row.uuid,
        userId: row.user_id,
        taskName: row.task_name,
        isActive: true,
        isTemplate: row.is_template === 1,
        settings: {
          autobuyAmount: row.autobuy_amount,
          maxMcap: row.max_mcap,
          minMcap: row.min_mcap,
          maxLp: row.max_lp,
          minLp: row.min_lp,
          slippage: row.slippage,
          priorityFee: row.priority_fee,
          antimevTip: row.antimev_tip || 0.001,
          useAntiMev: row.use_antimev === 1,
          antiDuplicate: row.anti_duplicate === 1,
          firstBuyOnly: row.first_buy_only === 1,
          maxBuysPerToken: row.max_buys_per_token
        },
        channels: [], // We don't need all channels for execution
        createdAt: new Date(row.created_at),
        updatedAt: new Date(row.updated_at)
      } as TaskWithChannels));

      resolve(tasks);
    });
  });
}

/**
 * Toggle channel active status within a task
 *
 * ⚠️ SECURITY WARNING: INTERNAL USE ONLY - NO OWNERSHIP VERIFICATION
 * This function does NOT verify that the task belongs to any specific user.
 * Do NOT expose this function via public API. Use toggleTaskChannelByUuid() with router verification instead.
 */
export async function toggleTaskChannel(taskId: number, channelId: string, isActive: boolean): Promise<void> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    db.run(`
      UPDATE task_channels
      SET is_active = ?
      WHERE task_id = ? AND channel_id = ?
    `, [isActive ? 1 : 0, taskId, channelId], (err) => {
      if (err) {
        logger.error('Failed to toggle task channel', err);
        reject(err);
      } else {
        logger.info('Task channel toggled', { taskId, channelId, isActive });
        resolve();
      }
    });
  });
}

/**
 * Toggle task channel by UUID
 */
export async function toggleTaskChannelByUuid(uuid: string, channelId: string, isActive: boolean): Promise<void> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    // First get the internal ID for this UUID
    db.get('SELECT id FROM tasks WHERE uuid = ?', [uuid], (err, row: any) => {
      if (err) {
        logger.error('Failed to find task by UUID', err);
        reject(err);
        return;
      }

      if (!row) {
        reject(new Error('Task not found'));
        return;
      }

      // Use the existing function with the internal ID
      toggleTaskChannel(row.id, channelId, isActive)
        .then(resolve)
        .catch(reject);
    });
  });
}

/**
 * Get or create a template (draft task) for a user
 * User can only have one template at a time
 * If template exists, return it. If not, create a new one with defaults.
 */
export async function getOrCreateTemplate(userId: string): Promise<TaskWithChannels> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    // First check if user already has a template
    db.get(`
      SELECT * FROM tasks
      WHERE user_id = ? AND is_template = 1
    `, [userId], async (err, row: any) => {
      if (err) {
        logger.error('Failed to check for existing template', err);
        reject(err);
        return;
      }

      if (row) {
        // Template exists, return it with channels
        try {
          const template = await getTaskByUuid(row.uuid);
          if (template) {
            resolve(template);
          } else {
            reject(new Error('Template not found'));
          }
        } catch (e) {
          reject(e);
        }
        return;
      }

      // No template exists, create a new one with defaults
      const uuid = randomUUID();
      const defaultSettings: TaskSettings = {
        autobuyAmount: 0.1,
        slippage: 15,
        priorityFee: 0.001,
        antimevTip: 0.001,
        useAntiMev: false,
        antiDuplicate: true,
        firstBuyOnly: false,
        maxBuysPerToken: 0
      };

      db.run(`
        INSERT INTO tasks (
          uuid, user_id, task_name, is_active, is_template,
          autobuy_amount, slippage, priority_fee, antimev_tip, use_antimev, anti_duplicate, first_buy_only, max_buys_per_token
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        uuid,
        userId,
        'New Task',  // Default name
        0,  // is_active (template starts inactive)
        1,  // is_template (this is a template)
        defaultSettings.autobuyAmount,
        defaultSettings.slippage,
        defaultSettings.priorityFee,
        defaultSettings.antimevTip || 0.001,
        defaultSettings.useAntiMev === true ? 1 : 0,
        defaultSettings.antiDuplicate ? 1 : 0,
        defaultSettings.firstBuyOnly ? 1 : 0,
        defaultSettings.maxBuysPerToken
      ], function (err) {
        if (err) {
          logger.error('Failed to create template', err);
          reject(err);
          return;
        }

        logger.info('Template created', { uuid, userId });

        // Return the newly created template
        const template: TaskWithChannels = {
          id: this.lastID,
          uuid,
          userId,
          taskName: 'New Task',
          isActive: false,
          isTemplate: true,
          settings: defaultSettings,
          channels: [],
          createdAt: new Date(),
          updatedAt: new Date()
        };

        resolve(template);
      });
    });
  });
}

/**
 * Confirm a template (convert it to a real task)
 * Sets is_template to false and is_active to true
 */
export async function confirmTemplate(uuid: string, userId: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    db.run(`
      UPDATE tasks
      SET is_template = 0, is_active = 1, updated_at = CURRENT_TIMESTAMP
      WHERE uuid = ? AND user_id = ? AND is_template = 1
    `, [uuid, userId], function (err) {
      if (err) {
        logger.error('Failed to confirm template', err);
        reject(err);
        return;
      }

      if (this.changes === 0) {
        reject(new Error('Template not found or already confirmed'));
        return;
      }

      logger.info('Template confirmed as task', { uuid, userId });
      resolve();
    });
  });
}

/**
 * Delete user's template (if exists)
 */
export async function deleteTemplate(userId: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const db = getDatabase();

    // First get the template's internal ID to delete associated channels
    db.get(`SELECT id FROM tasks WHERE user_id = ? AND is_template = 1`, [userId], (err, row: any) => {
      if (err) {
        logger.error('Failed to find template', err);
        reject(err);
        return;
      }

      if (!row) {
        // No template to delete, that's fine
        resolve();
        return;
      }

      db.serialize(() => {
        // Delete task_channels first
        db.run(`DELETE FROM task_channels WHERE task_id = ?`, [row.id]);
        // Then delete the template
        db.run(`DELETE FROM tasks WHERE id = ?`, [row.id], (err) => {
          if (err) {
            logger.error('Failed to delete template', err);
            reject(err);
          } else {
            logger.info('Template deleted', { userId });
            resolve();
          }
        });
      });
    });
  });
}

// Export as object for consistent access
// Only expose UUID-based functions for external API access
// Integer ID functions are kept internal for database operations only
export const taskRepo = {
  // Public API functions (UUID-based for security)
  createTask,  // Returns UUID
  getUserTasks,  // Returns tasks with UUIDs
  getTaskByUuid,
  updateTaskByUuid,
  deleteTaskByUuid,
  addChannelsToTaskByUuid,
  removeChannelsFromTaskByUuid,
  toggleTaskChannelByUuid,

  // Template functions
  getOrCreateTemplate,
  confirmTemplate,
  deleteTemplate,

  // Internal only - for message processing (needs to be fast)
  getTasksForChannel  // Used internally by message handler

  // NOT EXPOSED - Internal functions using integer IDs:
  // - getTask (internal only)
  // - updateTask (internal only)
  // - deleteTask (internal only)
  // - addChannelsToTask (internal only)
  // - removeChannelsFromTask (internal only)
  // - toggleTaskChannel (internal only)
};