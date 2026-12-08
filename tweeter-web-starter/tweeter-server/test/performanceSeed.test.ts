// AI-assisted: see AI-ATTRIBUTION.md

import { DescribeTableCommand, UpdateTableCommand } from "@aws-sdk/client-dynamodb";
import {
  BatchGetCommand,
  BatchWriteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import { anything, instance, mock, when } from "@typestrong/ts-mockito";
import assert from "node:assert/strict";
import { it } from "node:test";
import type { FollowItem, UserItem } from "../src/dao/dynamodb/DynamoDbItems";
import { followeeIndexName } from "../src/dao/dynamodb/PersistenceConfig";
import {
  applySeedCapacity,
  boostedSeedCapacity,
  captureSeedCapacity,
  isCapacity,
} from "../src/scripts/performanceSeedCapacity";
import {
  PERFORMANCE_FOLLOWER_COUNT,
  seedAuthorAlias,
  seedFollowerAlias,
  seedPerformanceRows,
} from "../src/scripts/performanceSeedRows";

it("restores the original table and index capacity after a partial update failure", async () => {
  const target = {
    region: "us-east-2",
    usersTable: "TestUsers",
    followsTable: "TestFollows",
    followerIndex: followeeIndexName,
  };
  const original = {
    tableIds: { users: "users-id", follows: "follows-id" },
    users: { ReadCapacityUnits: 2, WriteCapacityUnits: 3 },
    follows: { ReadCapacityUnits: 4, WriteCapacityUnits: 5 },
    followerIndex: { ReadCapacityUnits: 6, WriteCapacityUnits: 7 },
  };
  const current = { ...original };
  const client = mock<DynamoDBDocumentClient>();
  when(client.send(anything())).thenCall(async (command: unknown) => {
    if (command instanceof DescribeTableCommand) {
      const users = command.input.TableName === target.usersTable;
      return { Table: {
        TableId: users ? current.tableIds.users : current.tableIds.follows,
        TableStatus: "ACTIVE",
        ProvisionedThroughput: users ? current.users : current.follows,
        GlobalSecondaryIndexes: users ? [] : [{
          IndexName: target.followerIndex,
          IndexStatus: "ACTIVE",
          ProvisionedThroughput: current.followerIndex,
        }],
      } } as never;
    }
    assert.ok(command instanceof UpdateTableCommand);
    const { TableName, ProvisionedThroughput, GlobalSecondaryIndexUpdates } = command.input;
    const indexUpdate = GlobalSecondaryIndexUpdates?.[0]?.Update;
    if (indexUpdate) {
      assert.equal(indexUpdate.IndexName, target.followerIndex);
      assert.ok(isCapacity(indexUpdate.ProvisionedThroughput));
      current.followerIndex = indexUpdate.ProvisionedThroughput;
    } else if (TableName === target.usersTable) {
      assert.ok(isCapacity(ProvisionedThroughput));
      current.users = ProvisionedThroughput;
    } else {
      throw new Error("Test Follows update failure");
    }
    return {} as never;
  });

  const aws = instance(client);
  const captured = await captureSeedCapacity(aws, target);
  assert.deepEqual(captured, original);
  await assert.rejects(applySeedCapacity(aws, target, boostedSeedCapacity(captured)), /Test Follows update failure/);
  assert.equal(current.users.WriteCapacityUnits, 200);
  assert.equal(current.followerIndex.ReadCapacityUnits, 25);
  assert.equal(current.followerIndex.WriteCapacityUnits, 200);
  await applySeedCapacity(aws, target, captured);
  assert.deepEqual(current, original);
});

it("retries unprocessed writes and resumes a 10,000-follower seed at its saved batch", async () => {
  process.env.USERS_TABLE_NAME = "TestUsers";
  process.env.FOLLOWS_TABLE_NAME = "TestFollows";
  const runId = "aabbccddeeff0011";
  const authorAlias = seedAuthorAlias(runId);
  const users = new Map<string, UserItem>();
  const follows = new Map<string, FollowItem>();
  const client = mock<DynamoDBDocumentClient>();
  const progress = { usersWritten: 0, followsWritten: 0 };
  let firstUnprocessed = true;
  let interrupt = true;
  let firstBatchAttempts = 0;
  let indexedPages = 0;
  const confirmedBatches: (typeof progress)[] = [];
  when(client.send(anything())).thenCall(async (command: unknown) => {
    if (command instanceof GetCommand) {
      return { Item: users.get(command.input.Key?.alias) } as never;
    }
    if (command instanceof PutCommand) {
      const item = command.input.Item as UserItem;
      assert.equal(item.followerCount, 0);
      assert.ok(command.input.ConditionExpression);
      users.set(item.alias, item);
      return {} as never;
    }
    if (command instanceof BatchWriteCommand) {
      const groups = command.input.RequestItems!;
      const records = Object.values(groups)[0];
      assert.ok(records.length > 0 && records.length <= 25);
      if (groups.TestUsers) {
        const firstAlias = records[0].PutRequest?.Item?.alias;
        if (firstAlias === seedFollowerAlias(runId, 1)) firstBatchAttempts++;
        if (interrupt && firstAlias === seedFollowerAlias(runId, 26)) {
          throw new Error("Test interrupted before next checkpoint");
        }
        const accepted = firstUnprocessed ? records.slice(0, -1) : records;
        for (const { PutRequest } of accepted) {
          const user = PutRequest?.Item as UserItem;
          assert.equal(user.followeeCount, 1);
          assert.equal(user.imageUrl, "");
          users.set(user.alias, user);
        }
        if (firstUnprocessed) {
          firstUnprocessed = false;
          return { UnprocessedItems: { TestUsers: records.slice(-1) } } as never;
        }
      } else {
        assert.equal(users.size, PERFORMANCE_FOLLOWER_COUNT + 1);
        for (const { PutRequest } of records) {
          const edge = PutRequest?.Item as FollowItem;
          assert.equal(edge.followeeAlias, authorAlias);
          follows.set(edge.followerAlias, edge);
        }
      }
      return {} as never;
    }
    if (command instanceof QueryCommand) {
      // Match the index's follower-alias order and continuation key.
      assert.equal(command.input.IndexName, followeeIndexName);
      const cursor = command.input.ExclusiveStartKey?.followerAlias ?? "";
      const items = [...follows.values()].filter(({ followerAlias }) => followerAlias > cursor);
      const page = items.slice(0, command.input.Limit);
      indexedPages++;
      return {
        Items: page,
        LastEvaluatedKey: items.length > page.length ? page.at(-1) : undefined,
      } as never;
    }
    if (command instanceof BatchGetCommand) {
      const keys = command.input.RequestItems?.TestUsers.Keys ?? [];
      return { Responses: { TestUsers: keys.map(({ alias }) => users.get(alias)) } } as never;
    }
    assert.ok(command instanceof UpdateCommand);
    const author = users.get(authorAlias);
    assert.ok(author);
    assert.equal(follows.size, PERFORMANCE_FOLLOWER_COUNT);
    author.followerCount = command.input.ExpressionAttributeValues?.[":total"];
    return {} as never;
  });

  const run = () => seedPerformanceRows(
    instance(client),
    runId,
    "seed-test-hash",
    progress,
    { users: 1_000_000_000, follows: 1_000_000_000 },
    async (checkpoint) => { confirmedBatches.push(checkpoint); },
    new AbortController().signal,
  );
  await assert.rejects(run(), /Test interrupted/);
  assert.deepEqual(progress, { usersWritten: 25, followsWritten: 0 });
  assert.equal(users.get(authorAlias)?.followerCount, 0);
  assert.ok(users.has(seedFollowerAlias(runId, 25)), "the unprocessed item was retried");
  interrupt = false;
  await run();

  assert.equal(firstBatchAttempts, 1);
  assert.equal(indexedPages, 10);
  assert.deepEqual(confirmedBatches.at(-1), {
    usersWritten: PERFORMANCE_FOLLOWER_COUNT,
    followsWritten: PERFORMANCE_FOLLOWER_COUNT,
  });
  assert.equal(users.size, PERFORMANCE_FOLLOWER_COUNT + 1);
  assert.equal(follows.size, PERFORMANCE_FOLLOWER_COUNT);
  assert.equal(users.get(authorAlias)?.followerCount, PERFORMANCE_FOLLOWER_COUNT);
});
