// AI-assisted: see AI-ATTRIBUTION.md

import { setTimeout as delay } from "node:timers/promises";
import { BatchGetCommand, DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import type { DaoPage } from "../PersistenceTypes";

export const MAX_BATCH_GET_SIZE = 100;

export async function readBatch<Item>(
  client: DynamoDBDocumentClient,
  tableName: string,
  keys: Record<string, unknown>[],
  maxAttempts: number,
  keyType: "user" | "story",
): Promise<Item[]> {
  let pending = keys;
  const items: Item[] = [];
  for (let attempt = 0; pending.length > 0 && attempt < maxAttempts; attempt++) {
    const response = await client.send(
      new BatchGetCommand({
        RequestItems: { [tableName]: { Keys: pending, ConsistentRead: true } },
      }),
    );
    items.push(...((response.Responses?.[tableName] ?? []) as Item[]));
    pending = response.UnprocessedKeys?.[tableName]?.Keys ?? [];
    if (pending.length > 0 && attempt + 1 < maxAttempts) {
      await delay(25 * 2 ** attempt);
    }
  }

  if (pending.length > 0) {
    throw new Error(`DynamoDB did not process ${pending.length} ${keyType} keys after retries`);
  }
  return items;
}

export async function conditionalWrite(write: () => Promise<unknown>): Promise<boolean> {
  try {
    await write();
    return true;
  } catch (error) {
    if (error instanceof Error && error.name === "ConditionalCheckFailedException") {
      return false;
    }
    throw error;
  }
}

export function validatePageSize(pageSize: number): void {
  if (!Number.isInteger(pageSize) || pageSize < 1) {
    throw new RangeError("Page size must be a positive integer");
  }
}

export function toDaoPage<T>(items: T[], pageSize: number): DaoPage<T> {
  return { items: items.slice(0, pageSize), hasMore: items.length > pageSize };
}
