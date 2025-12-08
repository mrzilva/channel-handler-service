/**
 * Buy Error Codes
 * Defines GraphQL error codes and their handling actions
 */

export const BUY_ERROR_CODES = {
  // Critical - Disable task + Notify user
  NOT_ENOUGH_SOL_BALANCE: 'NOT_ENOUGH_SOL_BALANCE',

  // Auth errors - handled internally by GraphQL error handler (auto token refresh + retry)
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  WALLET_NOT_FOUND: 'WALLET_NOT_FOUND',

  // Transient/Market errors - Log only (normal operation)
  LP_NOT_FOUND: 'LP_NOT_FOUND',
  MAIN_LP_NOT_FOUND: 'MAIN_LP_NOT_FOUND',
  NOT_ENOUGH_OR_TOO_LOW_LIQUIDITY: 'NOT_ENOUGH_OR_TOO_LOW_LIQUIDITY',
  TRANSACTION_SLIPPAGE: 'TRANSACTION_SLIPPAGE',
  TRANSACTION_TIMEOUT: 'TRANSACTION_TIMEOUT',
  TRANSACTION_FAILED: 'TRANSACTION_FAILED',

  // Filter errors - Log only (expected behavior from user settings)
  MARKET_CAP_BELOW_MIN: 'MARKET_CAP_BELOW_MIN',
  MARKET_CAP_ABOVE_MAX: 'MARKET_CAP_ABOVE_MAX',
  TAX_EXCEEDS_MAX: 'TAX_EXCEEDS_MAX',
  LP_VAULT_ABOVE_MAX: 'LP_VAULT_ABOVE_MAX',
  LP_VAULT_BELOW_MIN: 'LP_VAULT_BELOW_MIN',
  PRICE_IMPACT_EXCEEDS_MAX: 'PRICE_IMPACT_EXCEEDS_MAX',

  // Other
  PORTFOLIO_ALREADY_EXISTS: 'PORTFOLIO_ALREADY_EXISTS',
  INTERNAL_SERVER_ERROR: 'INTERNAL_SERVER_ERROR',
} as const;

export type BuyErrorCode = (typeof BUY_ERROR_CODES)[keyof typeof BUY_ERROR_CODES];

type ErrorAction = 'disable_and_notify' | 'notify_only' | 'log_only';

export const ERROR_ACTIONS: Record<
  string,
  {
    action: ErrorAction;
    notificationType?: 'task_disabled' | 'buy_skipped';
    message: string;
  }
> = {
  // Critical - Disable task + Notify user
  [BUY_ERROR_CODES.NOT_ENOUGH_SOL_BALANCE]: {
    action: 'disable_and_notify',
    notificationType: 'task_disabled',
    message: 'Insufficient SOL balance to execute buy order.',
  },

  // Filter errors - Notify user (buy skipped due to user settings)
  [BUY_ERROR_CODES.MARKET_CAP_BELOW_MIN]: {
    action: 'notify_only',
    notificationType: 'buy_skipped',
    message: 'Token market cap is below your minimum setting.',
  },
  [BUY_ERROR_CODES.MARKET_CAP_ABOVE_MAX]: {
    action: 'notify_only',
    notificationType: 'buy_skipped',
    message: 'Token market cap exceeds your maximum setting.',
  },
  [BUY_ERROR_CODES.TAX_EXCEEDS_MAX]: {
    action: 'notify_only',
    notificationType: 'buy_skipped',
    message: 'Token tax exceeds your maximum allowed.',
  },
  [BUY_ERROR_CODES.LP_VAULT_ABOVE_MAX]: {
    action: 'notify_only',
    notificationType: 'buy_skipped',
    message: 'LP vault exceeds your maximum setting.',
  },
  [BUY_ERROR_CODES.LP_VAULT_BELOW_MIN]: {
    action: 'notify_only',
    notificationType: 'buy_skipped',
    message: 'LP vault is below your minimum setting.',
  },
  [BUY_ERROR_CODES.PRICE_IMPACT_EXCEEDS_MAX]: {
    action: 'notify_only',
    notificationType: 'buy_skipped',
    message: 'Price impact exceeds your maximum allowed.',
  },

  // Other errors - Notify user
  [BUY_ERROR_CODES.PORTFOLIO_ALREADY_EXISTS]: {
    action: 'notify_only',
    notificationType: 'buy_skipped',
    message: 'Token already exists in your portfolio.',
  },
  [BUY_ERROR_CODES.NOT_ENOUGH_OR_TOO_LOW_LIQUIDITY]: {
    action: 'notify_only',
    notificationType: 'buy_skipped',
    message: 'Not enough liquidity or liquidity too low.',
  },
  [BUY_ERROR_CODES.TRANSACTION_SLIPPAGE]: {
    action: 'notify_only',
    notificationType: 'buy_skipped',
    message: 'Transaction failed due to slippage.',
  },

  // UNAUTHENTICATED and WALLET_NOT_FOUND are handled internally by GraphQL error handler
  // (auto token refresh + retry) - no Redis notification needed
  // All others default to log_only (handled in buyErrorHandler)
};
