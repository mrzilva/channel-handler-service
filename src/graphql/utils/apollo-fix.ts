import { ApolloLink, Operation, FetchResult, Observable, ApolloError } from "@apollo/client";
import { print } from "@apollo/client/utilities";
import { isNonNullObject } from "@apollo/client/utilities";
import { FormattedExecutionResult } from "graphql";
import { Client, Sink } from "graphql-ws";
import WebSocket from "ws";

// CloseEvent type for Node.js environment
type CloseEvent = {
  code: number;
  reason: string;
};

// https://developer.mozilla.org/en-US/docs/Web/API/WebSocket/close_event
function isLikeCloseEvent(val: unknown): val is CloseEvent {
  return isNonNullObject(val) && "code" in val && "reason" in val;
}

// https://developer.mozilla.org/en-US/docs/Web/API/WebSocket/error_event
function isLikeErrorEvent(err: unknown): err is Event {
  return isNonNullObject(err) && err.target?.readyState === WebSocket.CLOSED;
}

export class GraphQLWsLink extends ApolloLink {
  constructor(public readonly client: Client) {
    super();
  }

  public request(operation: Operation): Observable<FetchResult> {
    return new Observable((observer) => {
      return this.client.subscribe<FetchResult>({ ...operation, query: print(operation.query) }, {
        next: observer.next.bind(observer),
        complete: observer.complete.bind(observer),
        error: (err) => {
          if (err instanceof Error) {
            return observer.error(err);
          }
          const likeClose = isLikeCloseEvent(err);
          if (likeClose || isLikeErrorEvent(err)) {
            return observer.error(
              // reason will be available on clean closes
              new Error(`Socket closed${likeClose ? ` with event ${err.code}` : ""}${likeClose ? ` ${err.reason}` : ""}`)
            );
          }

          return observer.error(
            new ApolloError({
              graphQLErrors: Array.isArray(err) ? err : [err],
            })
          );
        },
        // casting around a wrong type in graphql-ws, which incorrectly expects `Sink<ExecutionResult>`
      } satisfies Sink<FormattedExecutionResult> as any);
    });
  }
}
