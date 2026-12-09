// AI-assisted: see AI-ATTRIBUTION.md

import {
  BatchWriteCommand,
  DynamoDBDocumentClient,
  QueryCommand,
} from "@aws-sdk/lib-dynamodb";
import { SendMessageBatchCommand, SQSClient } from "@aws-sdk/client-sqs";
import { anything, instance, mock, when } from "@typestrong/ts-mockito";
import type { SQSEvent } from "aws-lambda";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { StatusDto } from "tweeter-shared";
import { DynamoDbFeedDao } from "../src/dao/dynamodb/DynamoDbFeedDao";
import { DynamoDbStoryDao } from "../src/dao/dynamodb/DynamoDbStoryDao";
import { DynamoDbUserFollowDao } from "../src/dao/dynamodb/DynamoDbUserFollowDao";
import { processFeedJobs } from "../src/lambda/FeedJobLambda";
import type { FeedJob } from "../src/lambda/FeedQueue";
import { feedJobSize, feedJobStatus } from "../src/lambda/FeedQueue";
import { processPostedStatuses } from "../src/lambda/FollowFetcherLambda";
import { sendFeedJobs } from "../src/lambda/SendFeedJobs";

const status: StatusDto = {
  post: "Hello followers",
  timestamp: 100,
  user: { alias: "@author", firstName: "Test", lastName: "Author", imageUrl: "" },
};
const storyKey = { authorAlias: status.user.alias, timestamp: status.timestamp };

function sqsEvent(...messages: [id: string, body: string][]): SQSEvent {
  return {
    Records: messages.map(([messageId, body]) => ({
      messageId,
      body,
      receiptHandle: "test-receipt",
      attributes: {
        ApproximateReceiveCount: "1",
        SentTimestamp: "100",
        SenderId: "test",
        ApproximateFirstReceiveTimestamp: "100",
      },
      messageAttributes: {},
      md5OfBody: "",
      eventSource: "aws:sqs",
      eventSourceARN: "arn:aws:sqs:us-east-2:123456789012:test",
      awsRegion: "us-east-2",
    })),
  };
}

describe("Follow fetcher", () => {
  it("streams 10,000 indexed followers into one job and reports malformed records", async (t) => {
    t.mock.method(console, "error", () => {});
    process.env.FOLLOWS_TABLE_NAME = "Follows";
    const client = mock<DynamoDBDocumentClient>();
    const followers = Array.from(
      { length: 10000 },
      (_, index) => `@follower${String(index).padStart(5, "0")}`,
    );
    let offset = 0;
    when(client.send(anything())).thenCall(async (command: unknown) => {
      assert.ok(command instanceof QueryCommand);
      const { ExclusiveStartKey, Limit, IndexName } = command.input;
      const continuationKey = (followerAlias: string) => ({
        followerAlias,
        followeeAlias: storyKey.authorAlias,
      });
      assert.equal(IndexName, process.env.FOLLOWEE_INDEX_NAME ?? "followee-index");
      assert.equal(Limit, 1000);
      assert.deepEqual(
        ExclusiveStartKey,
        offset === 0 ? undefined : continuationKey(followers[offset - 1]),
      );
      const Items = followers.slice(offset, offset + Limit).map(continuationKey);
      offset += Items.length;
      return {
        Items,
        LastEvaluatedKey: offset === followers.length ? undefined : Items.at(-1),
      } as never;
    });

    const published: FeedJob[] = [];
    const result = await processPostedStatuses(
      sqsEvent(
        ["bad", "broken JSON"],
        ["valid", JSON.stringify({ ...storyKey, timestamp: String(storyKey.timestamp) })],
      ),
      new DynamoDbUserFollowDao(instance(client)),
      {
        getStatuses: async (keys) => {
          assert.deepEqual(keys, [storyKey]);
          return [status];
        },
      },
      async (jobs) => {
        published.push(...jobs);
      },
      99,
    );

    assert.deepEqual(result, { batchItemFailures: [{ itemIdentifier: "bad" }] });
    assert.equal(published.length, 1);
    assert.deepEqual(published.flatMap((job) => job.followerAliases), followers);
    assert.ok(published.every((job) => "status" in job && job.status === status));
    assert.equal(feedJobSize(5), 544);
    assert.equal(feedJobSize(1), 108);
  });

  it("splits long follower aliases before a job exceeds the SQS message limit", async () => {
    const aliases = Array.from(
      { length: 600 },
      (_, index) => `@${"x".repeat(2044)}${String(index).padStart(3, "0")}`,
    );
    const published: FeedJob[] = [];
    const result = await processPostedStatuses(
      sqsEvent(["post", JSON.stringify(storyKey)]),
      { async *getFollowerAliasPages() { yield aliases; } },
      { async getStatuses() { return [status]; } },
      async (jobs) => { published.push(...jobs); },
      99,
    );

    assert.deepEqual(result, { batchItemFailures: [] });
    assert.equal(published.length, 2);
    assert.deepEqual(published.flatMap((job) => job.followerAliases), aliases);
    assert.ok(published.every((job) => Buffer.byteLength(JSON.stringify(job)) <= 1024 * 1024));
  });
});

describe("Feed job worker", () => {
  it("reports only failed writes and handles the next job through its story key", async (t) => {
    t.mock.method(console, "error", () => {});
    const logged = t.mock.method(console, "info", () => {});
    const oversized = { ...status, user: { ...status.user, firstName: "a".repeat(65536) } };
    const secondJob = {
      ...feedJobStatus(oversized, storyKey),
      followerAliases: ["@reader", "@reader"],
    };
    assert.deepEqual(secondJob, { storyKey, followerAliases: ["@reader", "@reader"] });

    const result = await processFeedJobs(
      sqsEvent(
        ["failed", JSON.stringify({ status, followerAliases: ["@blocked"] })],
        ["success", JSON.stringify(secondJob)],
      ),
      {
        addStatusToFeeds: async (aliases, snapshot, writeRate) => {
          assert.equal(writeRate, 98.01);
          if (aliases[0] === "@blocked") {
            assert.deepEqual(snapshot, status);
            throw new Error("Test write failure");
          }
          assert.deepEqual(aliases, ["@reader"]);
          assert.deepEqual(snapshot, oversized);
        },
      },
      {
        getStatuses: async (keys) => {
          assert.deepEqual(keys, [storyKey]);
          return [oversized];
        },
      },
      99,
    );

    assert.deepEqual(result, { batchItemFailures: [{ itemIdentifier: "failed" }] });
    assert.deepEqual(JSON.parse(logged.mock.calls[0].arguments[0]), {
      event: "Feed job completed",
      ...storyKey,
      firstFollowerAlias: "@reader",
      recipientCount: 1,
    });
  });
});

describe("SQS feed job publishing", () => {
  it("batches up to ten messages and retries only failed entries", async () => {
    const client = mock<SQSClient>();
    const requests: SendMessageBatchCommand[] = [];
    when(client.send(anything())).thenCall(async (command: unknown) => {
      assert.ok(command instanceof SendMessageBatchCommand);
      requests.push(command);
      return requests.length === 1
        ? { Failed: [{ Id: "2", Code: "Unavailable", SenderFault: false }] } as never
        : {} as never;
    });

    const jobs = Array.from({ length: 12 }, (_, index) => ({
      status,
      followerAliases: [`@follower${index}`],
    }));
    await sendFeedJobs("test-queue", jobs, instance(client));

    assert.deepEqual(requests.map(({ input }) => input.Entries?.length), [10, 1, 2]);
    assert.ok(requests.every(({ input }) =>
      input.Entries?.every((entry) => entry.MessageGroupId === "feed-writes")));
    assert.deepEqual(requests[1].input.Entries, [requests[0].input.Entries?.[2]]);
  });
});

describe("Paced feed batch writes", () => {
  it("uses DynamoDB batches of at most 25 and retries unprocessed entries", async () => {
    process.env.FEEDS_TABLE_NAME = "Feeds";
    const client = mock<DynamoDBDocumentClient>();
    const writes: BatchWriteCommand[] = [];
    when(client.send(anything())).thenCall(async (command: unknown) => {
      assert.ok(command instanceof BatchWriteCommand);
      writes.push(command);
      const items = command.input.RequestItems?.Feeds ?? [];
      return writes.length === 1
        ? {
          UnprocessedItems: { Feeds: items.slice(0, 2) },
          ConsumedCapacity: [{ CapacityUnits: 23 }],
        } as never
        : { ConsumedCapacity: [{ CapacityUnits: items.length }] } as never;
    });

    const documentClient = instance(client);
    const dao = new DynamoDbFeedDao(new DynamoDbStoryDao(documentClient), documentClient);
    const aliases = Array.from({ length: 26 }, (_, index) => `@follower${index}`);
    await dao.addStatusToFeeds(aliases, status, 1_000_000);

    const batches = writes.map(({ input }) => input.RequestItems?.Feeds);
    assert.deepEqual(batches.map((batch) => batch?.length), [25, 2, 1]);
    assert.deepEqual(batches[1], batches[0]?.slice(0, 2));
    assert.ok(writes.every(({ input }) => input.ReturnConsumedCapacity === "TOTAL"));
  });

  it("reserves the final batch's write time using reported capacity", async () => {
    process.env.FEEDS_TABLE_NAME = "Feeds";
    const client = mock<DynamoDBDocumentClient>();
    when(client.send(anything())).thenCall(async () => ({
      ConsumedCapacity: [{ CapacityUnits: 3 }],
    }) as never);
    const documentClient = instance(client);
    const dao = new DynamoDbFeedDao(new DynamoDbStoryDao(documentClient), documentClient);

    const start = performance.now();
    await dao.addStatusToFeeds(["@reader"], status, 25);
    assert.ok(performance.now() - start >= 115);
  });
});
