/**
 * Buy GraphQL Operations
 * Simple wrapper for quickBuy mutation
 */

import { gql } from "@apollo/client/core";
import client from "./graphql-client";
import { getLoginInfo } from "./auth";
import { QuickBuyMutationMutation, QuickBuyMutationMutationVariables } from "../types/graphql";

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
export async function buy(userId: number, request: any) {
  // Get auth token for user
  const { accessToken } = await getLoginInfo(userId);

  // Execute buy
  const result = await client({ accessToken, userId }).mutate<QuickBuyMutationMutation, QuickBuyMutationMutationVariables>({
    mutation: quickBuyMutation,
    variables: { request }
  });

  return result.data?.quickBuy;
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
  priorityFee: number
): Promise<{ success: boolean; transactionId?: string; error?: string }> {
  try {

    const request = {
      tokenAddress,
      amount: buyAmount,
      slippage,
      priorityFee
    };

    const result = await buy(userId, request);

    if (result && result.sign) {
      return {
        success: true,
        transactionId: result.sign
      };
    } else if (result?.status?.error) {
      return {
        success: false,
        error: result.status.error
      };
    } else {
      return {
        success: false,
        error: 'Unknown error occurred during buy execution'
      };
    }
  } catch (error: any) {
    return {
      success: false,
      error: error.message || 'Failed to execute buy mutation'
    };
  }
}