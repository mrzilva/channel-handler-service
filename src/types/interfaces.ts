/**
 * TypeScript type definitions for the Channel Handler Service
 * Defines all data structures used throughout the application
 */

// Task settings (applied to all channels in the task)
export type TaskSettings = {
  autobuyAmount: number; // Amount in SOL to buy
  maxMcap?: number; // Maximum market cap (NOT AVAILABLE DATA YET ABOUT TOKEN)
  minMcap?: number; // Minimum market cap (NOT AVAILABLE DATA YET ABOUT TOKEN)
  maxLp?: number; // Maximum liquidity pool (NOT AVAILABLE DATA YET ABOUT TOKEN)
  minLp?: number; // Minimum liquidity pool (NOT AVAILABLE DATA YET ABOUT TOKEN)
  slippage: number; // Slippage percentage
  priorityFee: number; // Priority fee for transactions
  antimevTip?: number; // Anti-MEV tip value (stored regardless of toggle state)
  useAntiMev?: boolean; // Enable/disable anti-MEV protection (toggle)
  antiDuplicate: boolean; // Prevent duplicate buys
  firstBuyOnly: boolean; // Skip token after first execution attempt (regardless of result)
  maxBuysPerToken: number; // Max buys per token (0 = unlimited)
};

// User task record
export type Task = {
  id: number; // Internal ID for DB relations
  uuid: string; // Public UUID for API access
  userId: string;
  taskName: string;
  isActive: boolean;
  isTemplate: boolean; // True if this is a draft/template, false if confirmed task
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
  status: "pending" | "success" | "failed";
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
};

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

// Token blacklist entry
export type TokenBlacklistEntry = {
  id?: number;
  uuid: string;
  taskId: number;
  tokenAddress: string;
  reason?: string;
  addedBy?: string;
  addedAt?: Date;
};

// Telegram account for multi-account support
export type TelegramAccount = {
  id: number;
  uuid: string;
  accountName: string;
  phoneNumber: string;
  telegramUserId?: string;  // Telegram user ID (bigint as string) for same-user detection
  sessionString: string;
  apiId: number;
  apiHash: string;
  isActive: boolean;
  isConnected: boolean;
  lastConnectedAt?: Date;
  lastDisconnectReason?: string;
  messagesProcessed: number;
  addedAt: Date;
  addedBy?: string;
};

// Account-channel join status
export type AccountChannelStatus = {
  id: number;
  accountId: number;
  channelId: string;
  joinStatus: 'joined' | 'pending' | 'failed' | 'left';
  joinedAt?: Date;
  joinAttempts: number;
  lastJoinAttempt?: Date;
  lastError?: string;
};
