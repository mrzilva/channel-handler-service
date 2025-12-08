/**
 * Buy GraphQL Operations
 * Simple wrapper for quickBuy mutation
 */

import { gql } from "@apollo/client/core";
import client from "./graphql-client";
import { getLoginInfo } from "./auth";
import {
  QuickBuyMutationMutation,
  QuickBuyMutationMutationVariables,
} from "../types/graphql";
import ErrorHandler from "./utils/errorHandler";
import { measureAsyncPerformance } from "../utils/performance";
import logger from "../utils/logger";

export const NativeSOL = "11111111111111111111111111111111";

const errorHandler = new ErrorHandler();

/**
 * Quick buy mutation
 */
const quickBuyMutation = gql`
  mutation QuickBuyMutation($request: BuyRequest!) {
    quickBuy(request: $request) {
      id
      sign
      status {
        confirmed
        error
      }
      baseToken {
        mint
        name
        symbol
        decimals
      }
      quoteToken {
        mint
        name
        symbol
      }
      porfolioDelta {
        profit
        baseHoldingAmount
        quoteHoldingAmount
      }
    }
  }
`;

/**
 * Execute buy - simple wrapper
 * Caller handles all logic, this just executes
 */
export async function buy(
  userId: number,
  request: QuickBuyMutationMutationVariables["request"]
) {
  return measureAsyncPerformance(
    "buy",
    async () => {
      const operation = async () => {
        // Get authentication info
        const { accessToken } = await getLoginInfo(userId);

        // Execute the mutation with auth token
        const result = await client({ accessToken, userId }).mutate<
          QuickBuyMutationMutation,
          QuickBuyMutationMutationVariables
        >({
          mutation: quickBuyMutation,
          variables: { request },
        });

        return result.data?.quickBuy;
      };

      // Execute with error handling (auth refresh on 401)
      return errorHandler.withErrorHandling(userId, operation);
    },
    `userId=${userId}, token=${request.tokenOut}`
  );
}

/**
 * Execute buy mutation wrapper for buyExecutor service
 * Returns standardized response expected by the service
 */
// TODO: rewrite to use object parameter
export async function executeBuyMutation(
  userId: number,
  tokenAddress: string,
  buyAmount: number,
  slippage: number,
  priorityFee: number,
  antimevTip: number = 0,
  useAntiMev: boolean
): Promise<{
  success: boolean;
  transactionId?: string;
  error?: string;
  errorCode?: string;
}> {
  try {
    const request: QuickBuyMutationMutationVariables["request"] = {
      tokenIn: NativeSOL,
      tokenOut: tokenAddress,
      amountIn: {
        amount: buyAmount.toString(),
      },
      extra: {
        slippage: slippage,
        tip: priorityFee > 0 ? priorityFee : undefined,
        mevTip: antimevTip > 0 ? antimevTip : undefined,
        useAntiMev: useAntiMev,
        // bypassDublicateGuard: byPassBuyGuard,
      },
    };
    logger.info(`Executing buy mutation for user=${userId}`, request);
    const result = await buy(userId, request);

    if (result && result.sign) {
      return {
        success: true,
        transactionId: result.sign,
      };
    } else if (result?.status?.error) {
      return {
        success: false,
        error: result.status.error,
      };
    } else {
      return {
        success: false,
        error: "Unknown error occurred during buy execution",
      };
    }
  } catch (error: any) {
    // Extract error code from GraphQL error extensions
    let errorCode: string | undefined;
    if (error.graphQLErrors?.[0]?.extensions?.code) {
      errorCode = error.graphQLErrors[0].extensions.code;
    }

    return {
      success: false,
      error: error.message || "Failed to execute buy mutation",
      errorCode,
    };
  }
}
