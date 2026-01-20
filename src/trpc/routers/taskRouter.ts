/**
 * Task Router
 * tRPC procedures for managing user tasks
 */

import { z } from "zod";
import { router, protectedProcedure } from "../trpc";
import { TRPCError } from "@trpc/server";
import { taskRepo } from "../../database/repositories/taskRepo";
import logger from "../../utils/logger";
import type { TaskSettings } from "../../types/interfaces";

// Validation schema for task settings
const taskSettingsSchema = z.object({
  autobuyAmount: z.number().min(0.001).default(0.1),
  maxMcap: z.number().optional(),
  minMcap: z.number().optional(),
  maxLp: z.number().optional(),
  minLp: z.number().optional(),
  slippage: z.number().min(0).max(100).default(15),
  priorityFee: z.number().min(0).default(0.001),
  antimevTip: z.number().min(0).optional(),
  useAntiMev: z.boolean().default(false),
  antiDuplicate: z.boolean().default(false),
  firstBuyOnly: z.boolean().default(false),
  maxBuysPerToken: z.number().min(0).max(99999999).default(0),
});
export const taskRouter = router({
  /**
   * Create a new task
   */
  create: protectedProcedure
    .input(
      z.object({
        userId: z.string().min(1),
        taskName: z.string().min(1).max(100),
        settings: taskSettingsSchema,
        channelIds: z.array(z.string()).optional(),
      })
    )
    .mutation(async ({ input }) => {
      try {
        // Ensure all required fields have values (apply defaults from schema)
        const settingsWithDefaults: TaskSettings = {
          autobuyAmount: input.settings.autobuyAmount || 0.1,
          slippage: input.settings.slippage || 15,
          priorityFee: input.settings.priorityFee || 0.001,
          antimevTip: input.settings.antimevTip || 0.001,
          useAntiMev: input.settings.useAntiMev ?? false,
          antiDuplicate: input.settings.antiDuplicate ?? false,
          firstBuyOnly: input.settings.firstBuyOnly ?? false,
          maxBuysPerToken: input.settings.maxBuysPerToken || 0,
          maxMcap: input.settings.maxMcap,
          minMcap: input.settings.minMcap,
          maxLp: input.settings.maxLp,
          minLp: input.settings.minLp,
        };

        const taskUuid = await taskRepo.createTask(
          input.userId,
          input.taskName,
          settingsWithDefaults,
          input.channelIds || []
        );

        logger.info("Task created", {
          taskUuid,
          userId: input.userId,
          taskName: input.taskName,
        });

        return {
          success: true,
          taskUuid, // Return UUID instead of ID
          message: "Task created successfully",
        };
      } catch (error) {
        logger.error("Failed to create task", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to create task",
        });
      }
    }),

  /**
   * List user's tasks with pagination
   */
  list: protectedProcedure
    .input(
      z.object({
        userId: z.string().min(1),
        page: z.number().min(1).default(1),
        limit: z.number().min(1).max(100).default(10),
      })
    )
    .query(async ({ input }) => {
      try {
        const page = input.page;
        const limit = input.limit;
        const offset = (page - 1) * limit;

        // Get all tasks to calculate total
        const allTasks = await taskRepo.getUserTasks(input.userId);
        const totalCount = allTasks.length;
        const totalPages = Math.ceil(totalCount / limit);

        // Slice for pagination
        const tasks = allTasks.slice(offset, offset + limit);

        return {
          success: true,
          tasks,
          pagination: {
            page,
            limit,
            totalCount,
            totalPages,
          },
        };
      } catch (error) {
        logger.error("Failed to list tasks", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to list tasks",
        });
      }
    }),

  /**
   * Get a specific task with details
   */
  get: protectedProcedure
    .input(
      z.object({
        userId: z.string().min(1),
        taskUuid: z.string().uuid(), // Validate UUID format
      })
    )
    .query(async ({ input }) => {
      try {
        const task = await taskRepo.getTaskByUuid(input.taskUuid);

        if (!task) {
          logger.warn("Task not found for get", {
            taskUuid: input.taskUuid,
            userId: input.userId,
          });
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Task not found",
          });
        }

        // Verify ownership
        if (task.userId !== input.userId) {
          logger.warn("User does not have access to task for get", {
            taskUuid: input.taskUuid,
            requestUserId: input.userId,
            taskOwnerId: task.userId,
          });
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "You do not have access to this task",
          });
        }

        return {
          success: true,
          task,
        };
      } catch (error) {
        if (
          error instanceof TRPCError &&
          (error.code === "NOT_FOUND" || error.code === "FORBIDDEN")
        ) {
          throw error;
        }
        logger.error("Failed to get task", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to get task",
        });
      }
    }),

  /**
   * Update task settings
   */
  update: protectedProcedure
    .input(
      z.object({
        userId: z.string().min(1),
        taskUuid: z.string().uuid(), // Change to UUID
        taskName: z.string().min(1).max(100).optional(),
        isActive: z.boolean().optional(),
        settings: taskSettingsSchema.partial().optional(),
      })
    )
    .mutation(async ({ input }) => {
      try {
        // Verify ownership
        const task = await taskRepo.getTaskByUuid(input.taskUuid);
        if (!task) {
          logger.warn("Task not found for update", {
            taskUuid: input.taskUuid,
            userId: input.userId,
          });
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Task not found",
          });
        }
        if (task.userId !== input.userId) {
          logger.warn("User does not have access to task for update", {
            taskUuid: input.taskUuid,
            requestUserId: input.userId,
            taskOwnerId: task.userId,
          });
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "You do not have access to this task",
          });
        }

        await taskRepo.updateTaskByUuid(input.taskUuid, {
          taskName: input.taskName,
          isActive: input.isActive,
          settings: input.settings,
        });

        logger.info("Task updated", {
          taskUuid: input.taskUuid,
          userId: input.userId,
        });

        return {
          success: true,
          message: "Task updated successfully",
        };
      } catch (error) {
        if (
          error instanceof TRPCError &&
          (error.code === "FORBIDDEN" || error.code === "NOT_FOUND")
        ) {
          throw error;
        }
        logger.error("Failed to update task", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to update task",
        });
      }
    }),

  /**
   * Reset task settings to default values
   */
  resetToDefaults: protectedProcedure
    .input(
      z.object({
        userId: z.string().min(1),
        taskUuid: z.string().uuid(),
      })
    )
    .mutation(async ({ input }) => {
      try {
        // Verify ownership
        const task = await taskRepo.getTaskByUuid(input.taskUuid);
        if (!task) {
          logger.warn("Task not found for resetToDefaults", {
            taskUuid: input.taskUuid,
            userId: input.userId,
          });
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Task not found",
          });
        }
        if (task.userId !== input.userId) {
          logger.warn("User does not have access to task for resetToDefaults", {
            taskUuid: input.taskUuid,
            requestUserId: input.userId,
            taskOwnerId: task.userId,
          });
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "You do not have access to this task",
          });
        }

        // Default settings values
        const defaultSettings: TaskSettings = {
          autobuyAmount: 0.1,
          slippage: 15,
          priorityFee: 0.001,
          antimevTip: 0.001,
          useAntiMev: false,
          antiDuplicate: false,
          firstBuyOnly: false,
          maxBuysPerToken: 0,
          maxMcap: undefined,
          minMcap: undefined,
          maxLp: undefined,
          minLp: undefined,
        };

        await taskRepo.updateTaskByUuid(input.taskUuid, {
          settings: defaultSettings,
        });

        logger.info("Task settings reset to defaults", {
          taskUuid: input.taskUuid,
          userId: input.userId,
        });

        return {
          success: true,
          message: "Task settings reset to defaults",
          settings: defaultSettings,
        };
      } catch (error) {
        if (
          error instanceof TRPCError &&
          (error.code === "FORBIDDEN" || error.code === "NOT_FOUND")
        ) {
          throw error;
        }
        logger.error("Failed to reset task settings", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to reset task settings",
        });
      }
    }),

  /**
   * Delete a task
   */
  delete: protectedProcedure
    .input(
      z.object({
        userId: z.string().min(1),
        taskUuid: z.string().uuid(), // Change to UUID
      })
    )
    .mutation(async ({ input }) => {
      try {
        // Verify ownership
        const task = await taskRepo.getTaskByUuid(input.taskUuid);
        if (!task) {
          logger.warn("Task not found for delete", {
            taskUuid: input.taskUuid,
            userId: input.userId,
          });
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Task not found",
          });
        }
        if (task.userId !== input.userId) {
          logger.warn("User does not have access to task for delete", {
            taskUuid: input.taskUuid,
            requestUserId: input.userId,
            taskOwnerId: task.userId,
          });
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "You do not have access to this task",
          });
        }

        await taskRepo.deleteTaskByUuid(input.taskUuid);

        logger.info("Task deleted", {
          taskUuid: input.taskUuid,
          userId: input.userId,
        });

        return {
          success: true,
          message: "Task deleted successfully",
        };
      } catch (error) {
        if (
          error instanceof TRPCError &&
          (error.code === "FORBIDDEN" || error.code === "NOT_FOUND")
        ) {
          throw error;
        }
        logger.error("Failed to delete task", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to delete task",
        });
      }
    }),

  /**
   * Add channels to a task
   */
  addChannels: protectedProcedure
    .input(
      z.object({
        userId: z.string().min(1),
        taskUuid: z.string().uuid(),
        channelIds: z.array(z.string()),
      })
    )
    .mutation(async ({ input }) => {
      try {
        // Verify ownership
        const task = await taskRepo.getTaskByUuid(input.taskUuid);
        if (!task) {
          logger.warn("Task not found for addChannels", {
            taskUuid: input.taskUuid,
            userId: input.userId,
          });
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Task not found",
          });
        }
        if (task.userId !== input.userId) {
          logger.warn("User does not have access to task for addChannels", {
            taskUuid: input.taskUuid,
            requestUserId: input.userId,
            taskOwnerId: task.userId,
          });
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "You do not have access to this task",
          });
        }

        await taskRepo.addChannelsToTaskByUuid(
          input.taskUuid,
          input.channelIds
        );

        logger.info("Channels added to task", {
          taskUuid: input.taskUuid,
          channelCount: input.channelIds.length,
        });

        return {
          success: true,
          message: `${input.channelIds.length} channels added to task`,
        };
      } catch (error) {
        if (
          error instanceof TRPCError &&
          (error.code === "FORBIDDEN" || error.code === "NOT_FOUND")
        ) {
          throw error;
        }
        logger.error("Failed to add channels to task", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to add channels to task",
        });
      }
    }),

  /**
   * Remove channels from a task
   */
  removeChannels: protectedProcedure
    .input(
      z.object({
        userId: z.string().min(1),
        taskUuid: z.string().uuid(),
        channelIds: z.array(z.string()),
      })
    )
    .mutation(async ({ input }) => {
      try {
        // Verify ownership
        const task = await taskRepo.getTaskByUuid(input.taskUuid);
        if (!task) {
          logger.warn("Task not found for removeChannels", {
            taskUuid: input.taskUuid,
            userId: input.userId,
          });
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Task not found",
          });
        }
        if (task.userId !== input.userId) {
          logger.warn("User does not have access to task for removeChannels", {
            taskUuid: input.taskUuid,
            requestUserId: input.userId,
            taskOwnerId: task.userId,
          });
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "You do not have access to this task",
          });
        }

        await taskRepo.removeChannelsFromTaskByUuid(
          input.taskUuid,
          input.channelIds
        );

        logger.info("Channels removed from task", {
          taskUuid: input.taskUuid,
          channelCount: input.channelIds.length,
        });

        return {
          success: true,
          message: `${input.channelIds.length} channels removed from task`,
        };
      } catch (error) {
        if (
          error instanceof TRPCError &&
          (error.code === "FORBIDDEN" || error.code === "NOT_FOUND")
        ) {
          throw error;
        }
        logger.error("Failed to remove channels from task", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to remove channels from task",
        });
      }
    }),

  /**
   * Get user's execution history with pagination
   */
  executionHistory: protectedProcedure
    .input(
      z.object({
        userId: z.string().min(1),
        page: z.number().min(1).default(1),
        limit: z.number().min(1).max(100).default(10),
      })
    )
    .query(async ({ input }) => {
      try {
        const page = input.page;
        const limit = input.limit;
        const offset = (page - 1) * limit;

        // Import execution repo
        const { getUserExecutions } = await import(
          "../../database/repositories/executionRepo"
        );

        const result = await getUserExecutions(input.userId, limit, offset);
        const totalPages = Math.ceil(result.total / limit);

        return {
          success: true,
          executions: result.executions,
          pagination: {
            page,
            limit,
            totalCount: result.total,
            totalPages,
          },
        };
      } catch (error) {
        logger.error("Failed to get execution history", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to get execution history",
        });
      }
    }),

  /**
   * Toggle channel active status within a task
   */
  toggleChannel: protectedProcedure
    .input(
      z.object({
        userId: z.string().min(1),
        taskUuid: z.string().uuid(),
        channelId: z.string(),
        isActive: z.boolean(),
      })
    )
    .mutation(async ({ input }) => {
      try {
        // Verify ownership
        const task = await taskRepo.getTaskByUuid(input.taskUuid);
        if (!task) {
          logger.warn("Task not found for toggleChannel", {
            taskUuid: input.taskUuid,
            userId: input.userId,
          });
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Task not found",
          });
        }
        if (task.userId !== input.userId) {
          logger.warn("User does not have access to task for toggleChannel", {
            taskUuid: input.taskUuid,
            requestUserId: input.userId,
            taskOwnerId: task.userId,
          });
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "You do not have access to this task",
          });
        }

        await taskRepo.toggleTaskChannelByUuid(
          input.taskUuid,
          input.channelId,
          input.isActive
        );

        logger.info("Task channel toggled", {
          taskUuid: input.taskUuid,
          channelId: input.channelId,
          isActive: input.isActive,
        });

        return {
          success: true,
          message: `Channel ${input.isActive ? "enabled" : "disabled"
            } for task`,
        };
      } catch (error) {
        if (
          error instanceof TRPCError &&
          (error.code === "FORBIDDEN" || error.code === "NOT_FOUND")
        ) {
          throw error;
        }
        logger.error("Failed to toggle task channel", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to toggle channel status",
        });
      }
    }),

  /**
   * Update a single field of a task
   * Automatically detects which field to update based on the input shape
   * Perfect for Telegram bot one-button-one-value updates
   */
  updateSingleField: protectedProcedure
    .input(
      z.object({
        userId: z.string().min(1),
        taskUuid: z.string().uuid(),
        update: z.union([
          // Task-level fields
          z.object({ taskName: z.string().min(1).max(100) }),
          z.object({ isActive: z.boolean() }),

          // Settings fields
          z.object({ autobuyAmount: z.number().min(0.001) }),
          z.object({ slippage: z.number().min(0.1).max(100) }),
          z.object({ priorityFee: z.number().min(0) }),
          z.object({ antimevTip: z.number().min(0) }),
          z.object({ useAntiMev: z.boolean() }),
          z.object({ maxMcap: z.number().min(0).nullable() }),
          z.object({ minMcap: z.number().min(0).nullable() }),
          z.object({ maxLp: z.number().min(0).nullable() }),
          z.object({ minLp: z.number().min(0).nullable() }),
          z.object({ antiDuplicate: z.boolean() }),
          z.object({ firstBuyOnly: z.boolean() }),
          z.object({ maxBuysPerToken: z.number().min(0).max(99999999) }),
        ]),
      })
    )
    .mutation(async ({ input }) => {
      try {
        // Verify task ownership
        const task = await taskRepo.getTaskByUuid(input.taskUuid);
        if (!task) {
          logger.warn("Task not found for updateSingleField", {
            taskUuid: input.taskUuid,
            userId: input.userId,
          });
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Task not found",
          });
        }

        if (task.userId !== input.userId) {
          logger.warn(
            "User does not have access to task for updateSingleField",
            {
              taskUuid: input.taskUuid,
              requestUserId: input.userId,
              taskOwnerId: task.userId,
            }
          );
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "You do not have access to this task",
          });
        }

        // Detect which field is being updated
        const updateKeys = Object.keys(input.update);
        if (updateKeys.length !== 1) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Exactly one field must be provided for update",
          });
        }

        const fieldName = updateKeys[0];
        const value = (input.update as any)[fieldName];

        // Build update object for taskRepo
        const updates: Parameters<typeof taskRepo.updateTaskByUuid>[1] = {};

        // Task-level fields
        if (fieldName === "taskName") {
          updates.taskName = value as string;
        } else if (fieldName === "isActive") {
          updates.isActive = value as boolean;
        } else {
          // All other fields are settings
          updates.settings = { [fieldName]: value } as Partial<TaskSettings>;
        }

        // Perform the update
        await taskRepo.updateTaskByUuid(input.taskUuid, updates);

        logger.info("Single field updated successfully", {
          taskUuid: input.taskUuid,
          field: fieldName,
          value,
          userId: input.userId,
        });

        // Return raw data - let the client handle formatting
        return {
          success: true,
          field: fieldName,
          value,
        };
      } catch (error) {
        if (error instanceof TRPCError) throw error;

        logger.error("Failed to update single field", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to update field",
        });
      }
    }),

  /**
   * Get or create a template (draft task)
   * User can only have one template at a time
   * Returns existing template if one exists, otherwise creates a new one with defaults
   */
  getOrCreateTemplate: protectedProcedure
    .input(
      z.object({
        userId: z.string().min(1),
      })
    )
    .mutation(async ({ input }) => {
      try {
        const template = await taskRepo.getOrCreateTemplate(input.userId);

        logger.info("Template retrieved/created", {
          taskUuid: template.uuid,
          userId: input.userId,
          isNew: template.createdAt.getTime() > Date.now() - 1000, // Created in last second
        });

        return {
          success: true,
          template,
          message: "Template ready",
        };
      } catch (error) {
        logger.error("Failed to get/create template", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to get or create template",
        });
      }
    }),

  /**
   * Confirm a template (convert to real task)
   * Sets is_template to false and is_active to true
   */
  confirmTemplate: protectedProcedure
    .input(
      z.object({
        userId: z.string().min(1),
        taskUuid: z.string().uuid(),
      })
    )
    .mutation(async ({ input }) => {
      try {
        // Verify this is the user's template
        const task = await taskRepo.getTaskByUuid(input.taskUuid);

        if (!task) {
          logger.warn("Template not found for confirmTemplate", {
            taskUuid: input.taskUuid,
            userId: input.userId,
          });
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Template not found",
          });
        }

        if (task.userId !== input.userId) {
          logger.warn(
            "User does not have access to template for confirmTemplate",
            {
              taskUuid: input.taskUuid,
              requestUserId: input.userId,
              taskOwnerId: task.userId,
            }
          );
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "You do not have access to this template",
          });
        }

        if (!task.isTemplate) {
          logger.warn("Task is already confirmed", {
            taskUuid: input.taskUuid,
            userId: input.userId,
          });
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "This task is already confirmed",
          });
        }

        await taskRepo.confirmTemplate(input.taskUuid, input.userId);

        logger.info("Template confirmed as task", {
          taskUuid: input.taskUuid,
          userId: input.userId,
        });

        return {
          success: true,
          taskUuid: input.taskUuid,
          message: "Task created successfully",
        };
      } catch (error) {
        if (error instanceof TRPCError) throw error;

        logger.error("Failed to confirm template", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to confirm template",
        });
      }
    }),

  /**
   * Delete user's template (discard draft)
   */
  deleteTemplate: protectedProcedure
    .input(
      z.object({
        userId: z.string().min(1),
      })
    )
    .mutation(async ({ input }) => {
      try {
        await taskRepo.deleteTemplate(input.userId);

        logger.info("Template deleted", { userId: input.userId });

        return {
          success: true,
          message: "Template deleted",
        };
      } catch (error) {
        logger.error("Failed to delete template", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to delete template",
        });
      }
    }),
});
