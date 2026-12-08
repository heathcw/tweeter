// AI-assisted: see AI-ATTRIBUTION.md

import { BatchWriteCommand, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import type { BatchWriteCommandInput, DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { setTimeout as delay } from "node:timers/promises";
import type { UserRecord } from "../dao/PersistenceTypes";
import { toUserItem } from "../dao/dynamodb/DynamoDbItems";
import type { FollowItem } from "../dao/dynamodb/DynamoDbItems";
import { DynamoDbUserFollowDao } from "../dao/dynamodb/DynamoDbUserFollowDao";
import { tableNames } from "../dao/dynamodb/PersistenceConfig";
import { waitFor } from "../util/waitFor";

export const PERFORMANCE_FOLLOWER_COUNT = 10_000;
export const SEED_BATCH_SIZE = 25;
const MAX_WRITE_ATTEMPTS = 8;

type WriteRequest = NonNullable<BatchWriteCommandInput["RequestItems"]>[string][number];

export interface SeedProgress {
  usersWritten: number;
  followsWritten: number;
}

export function seedAuthorAlias(runId: string): string {
  return `@m4b${runId}author`;
}

export function seedFollowerAlias(runId: string, position: number): string {
  return `@m4b${runId}f${String(position).padStart(5, "0")}`;
}

export async function seedPerformanceRows(
  client: DynamoDBDocumentClient,
  runId: string,
  passwordHash: string,
  progress: SeedProgress,
  rates: { users: number; follows: number },
  checkpoint: (progress: SeedProgress) => Promise<void>,
  signal: AbortSignal,
): Promise<void> {
  signal.throwIfAborted();
  const dao = new DynamoDbUserFollowDao(client);
  const authorAlias = seedAuthorAlias(runId);
  const author: UserRecord = {
    alias: authorAlias,
    firstName: "Performance",
    lastName: "Author",
    imageUrl: "",
    passwordHash,
    followerCount: 0,
    followeeCount: 0,
  };
  const existingAuthor = await dao.getUser(authorAlias);
  if (existingAuthor) {
    const alreadyCounted =
      existingAuthor.followerCount === PERFORMANCE_FOLLOWER_COUNT &&
      progress.followsWritten === PERFORMANCE_FOLLOWER_COUNT;
    if (
      existingAuthor.passwordHash !== passwordHash ||
      existingAuthor.followeeCount !== 0 ||
      (existingAuthor.followerCount !== 0 && !alreadyCounted)
    ) {
      throw new Error("The author alias is already in use or has changed since seeding");
    }
  } else if (
    progress.usersWritten > 0 ||
    progress.followsWritten > 0 ||
    !(await dao.createUser(author))
  ) {
    throw new Error("Could not reserve the seed author");
  }

  const followAliases = Array.from(
    { length: PERFORMANCE_FOLLOWER_COUNT },
    (_, index) => seedFollowerAlias(runId, index + 1),
  );
  const phases = [
    {
      table: tableNames.users,
      field: "usersWritten" as const,
      rate: rates.users,
      item: (alias: string) => toUserItem({
        ...author,
        alias,
        lastName: "Follower",
        followeeCount: 1,
      }),
    },
    {
      table: tableNames.follows,
      field: "followsWritten" as const,
      rate: rates.follows,
      item: (followerAlias: string): FollowItem => ({
        followerAlias,
        followeeAlias: authorAlias,
      }),
    },
  ];
  for (const { table, field, rate, item } of phases) {
    for (let start = progress[field]; start < followAliases.length; start += SEED_BATCH_SIZE) {
      signal.throwIfAborted();
      const batch = followAliases.slice(start, start + SEED_BATCH_SIZE);
      const writes: WriteRequest[] = batch.map((alias) => ({
        PutRequest: { Item: item(alias) },
      }));
      const started = performance.now();
      await writeBatch(client, table, writes, signal);
      await checkpoint({ ...progress, [field]: start + batch.length });
      progress[field] = start + batch.length;
      const remaining = (batch.length * 1000) / rate - (performance.now() - started);
      if (remaining > 0) await delay(Math.ceil(remaining), undefined, { signal });
    }
  }

  const expected = new Set(followAliases);
  await waitFor("all seed followers to appear in the follower index", async () => {
    const indexedAliases = new Set<string>();
    for await (const page of dao.getFollowerAliasPages(authorAlias, 1000)) {
      signal.throwIfAborted();
      for (const alias of page) {
        if (!expected.has(alias)) throw new Error(`Unexpected follower of ${authorAlias}: ${alias}`);
        indexedAliases.add(alias);
      }
    }
    return indexedAliases.size === PERFORMANCE_FOLLOWER_COUNT;
  }, 120_000, 2_000);

  signal.throwIfAborted();
  const sampleFollowers = await dao.getUsers([followAliases[0], followAliases.at(-1)!]);
  if (sampleFollowers.length !== 2 ||
    sampleFollowers.some(({ followerCount, followeeCount }) => followerCount !== 0 || followeeCount !== 1)) {
    throw new Error("Seed follower counts did not match the stored relationships");
  }
  await client.send(new UpdateCommand({
    TableName: tableNames.users,
    Key: { alias: authorAlias },
    UpdateExpression: "SET #followers = :total",
    ConditionExpression:
      "#passwordHash = :hash AND #followees = :zero AND #followers IN (:zero, :total)",
    ExpressionAttributeNames: {
      "#followers": "followerCount",
      "#followees": "followeeCount",
      "#passwordHash": "passwordHash",
    },
    ExpressionAttributeValues: {
      ":total": PERFORMANCE_FOLLOWER_COUNT,
      ":zero": 0,
      ":hash": passwordHash,
    },
  }));
  const savedAuthor = await dao.getUser(authorAlias);
  if (savedAuthor?.followerCount !== PERFORMANCE_FOLLOWER_COUNT) {
    throw new Error("The stored author count did not match the follower index");
  }
}

async function writeBatch(
  client: DynamoDBDocumentClient,
  tableName: string,
  requests: WriteRequest[],
  signal: AbortSignal,
): Promise<void> {
  let pending = requests;
  for (let attempt = 0; attempt < MAX_WRITE_ATTEMPTS; attempt++) {
    signal.throwIfAborted();
    const result = await client.send(new BatchWriteCommand({
      RequestItems: { [tableName]: pending },
    }));
    pending = result.UnprocessedItems?.[tableName] ?? [];
    if (pending.length === 0) return;
    if (attempt + 1 < MAX_WRITE_ATTEMPTS) {
      await delay(50 * 2 ** attempt, undefined, { signal });
    }
  }
  throw new Error(`DynamoDB left ${pending.length} writes unprocessed for ${tableName}`);
}
