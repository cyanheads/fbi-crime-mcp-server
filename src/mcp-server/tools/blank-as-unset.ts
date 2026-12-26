/** @fileoverview Normalize optional form fields before applying their validators and defaults. */
import { z } from '@cyanheads/mcp-ts-core';

/** Leave nonblank strings intact so each field controls padding and exact matching. */
export function blankAsUnset<T extends z.ZodType>(schema: T) {
  return z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    schema,
  );
}
