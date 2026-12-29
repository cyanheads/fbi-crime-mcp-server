/**
 * @fileoverview One retry budget and source-specific recovery for CDE and BJS reads.
 * @module services/source-retry
 */
import type { Context } from '@cyanheads/mcp-ts-core';
import { JsonRpcErrorCode, McpError, timeout } from '@cyanheads/mcp-ts-core/errors';
import { type RetryAttempt, withRetry } from '@cyanheads/mcp-ts-core/utils';

/** Leave time for the response within the MCP client's default 60-second call timeout. */
export const SOURCE_BUDGET_MS = 50_000;

function failureDetail({ code, data }: McpError, deadlineMs: number) {
  if (typeof data?.status === 'number') return `HTTP ${data.status}`;
  if (code !== JsonRpcErrorCode.Timeout) return 'no usable response';
  return deadlineMs === SOURCE_BUDGET_MS && data?.reason === 'retry_deadline_exceeded'
    ? `no response within ${SOURCE_BUDGET_MS / 1000} seconds`
    : 'request timed out';
}

/** Chained reads pass the time left on the original call, including earlier backoffs. */
export async function withSourceRetry<T>(
  source: 'FBI Crime Data Explorer' | 'BJS National Estimates API',
  ctx: Context,
  request: (attempt: RetryAttempt) => Promise<T>,
  deadlineMs = SOURCE_BUDGET_MS,
): Promise<T> {
  // A long Retry-After can stop the framework before it attaches retryAttempts.
  let attempts = 0;
  try {
    return await withRetry(
      (attempt) => {
        ctx.signal.throwIfAborted();
        if (attempt.remainingMs <= 1) {
          throw timeout(`No time remains for the ${source} request.`, {
            reason: 'retry_deadline_exceeded',
          });
        }
        attempts++;
        return request(attempt);
      },
      { operation: source, context: ctx, baseDelayMs: 1500, signal: ctx.signal, deadlineMs },
    );
  } catch (cause) {
    if (ctx.signal.aborted || !(cause instanceof McpError)) throw cause;
    const { code, data } = cause;
    if (
      (code !== JsonRpcErrorCode.ServiceUnavailable && code !== JsonRpcErrorCode.Timeout) ||
      data?.retryable === false ||
      data?.reason === 'bjs_html_response'
    )
      throw cause;

    const detail = failureDetail(cause, deadlineMs);
    const wait =
      typeof data?.retryAfter === 'number' && data.retryAfter > 60
        ? `${data.retryAfter} seconds`
        : 'a minute';
    throw new McpError(
      code,
      `The ${source} request failed (${detail} after ${attempts} attempt${attempts === 1 ? '' : 's'}).`,
      {
        ...data,
        retryAttempts: attempts,
        retryable: true,
        recovery: { hint: `Wait ${wait}, then repeat the same call with the same arguments.` },
      },
      { cause },
    );
  }
}
