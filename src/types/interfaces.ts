/**
 * TypeScript type definitions for the Channel Handler Service
 * Defines all data structures used throughout the application
 */

// Task settings (applied to all channels in the task)
export type TaskSettings = {
  autobuyAmount: number;      // Amount in SOL to buy
  maxMcap?: number;           // Maximum market cap
  minMcap?: number;           // Minimum market cap
  maxLp?: number;            // Maximum liquidity pool
  minLp?: number;            // Minimum liquidity pool
  slippage: number;          // Slippage percentage
  priorityFee: number;       // Priority fee for transactions
  antiDuplicate: boolean;    // Prevent duplicate buys
  maxBuysPerToken: number;   // Max buys per token
};

// User task record
export type Task = {
  id: number;           // Internal ID for DB relations
  uuid: string;         // Public UUID for API access
  userId: string;
  taskName: string;
  isActive: boolean;
  isTemplate: boolean;  // True if this is a draft/template, false if confirmed task
  settings: TaskSettings;
  createdAt: Date;
  updatedAt: Date;
};

// Task-channel relationship
export type TaskChannel = {
  taskId: number;
  channelId: string;
  channelDisplayName?: string;
  channelDescription?: string;
  isActive: boolean;
};

// Complete task with channels
export type TaskWithChannels = Task & {
  channels: TaskChannel[];
};

// Global channel info
export type Channel = {
  channelId: string;
  inviteLink: string;
  displayName: string;
  description?: string;
  isActive: boolean;
  addedAt?: Date;
  promoted: boolean;
};

// Buy execution record
export type ExecutionRecord = {
  id?: number;
  taskId: number;
  userId: string;
  channelId: string;
  channelName?: string;
  tokenAddress: string;
  tokenSymbol?: string;
  transactionSign?: string;
  amount: number;
  status: 'pending' | 'success' | 'failed';
  executionReason?: string;
  errorMessage?: string;
  createdAt?: Date;
  processedAt?: Date;
};

// GraphQL buy request
export type BuyRequest = {
  tokenAddress: string;
  amount: number;
  slippage: number;
  userId: number;
};

// GraphQL buy response
export type BuyResponse = {
  success: boolean;
  transactionSign?: string;
  error?: string;
};

// Token information
export type TokenInfo = {
  address: string;
  symbol?: string;
  name?: string;
  marketCap?: number;
  liquidity?: number;
  price?: number;
};

// API response wrapper
export type ApiResponse<T = unknown> = {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// Channel status
export interface ChannelStatus {
  channelId: string;
  isActive: boolean;
  isJoined: boolean;
  totalSubscribers: number;
  messagesProcessedToday: number;
  tokensDetectedToday: number;
  lastMessageAt?: Date;
}