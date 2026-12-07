// AI-assisted: see AI-ATTRIBUTION.md

import type { SQSBatchResponse, SQSEvent } from "aws-lambda";
import type { StatusDto } from "tweeter-shared";
import type { StoryKey } from "../dao/StoryDao";

const FEED_JOB_CONCURRENCY = 2;
const FEED_CAPACITY_TARGET = 0.95;
const TARGET_JOB_SECONDS = 6;
const MAX_JOB_RECIPIENTS = 250;
const MAX_INLINE_STATUS_BYTES = 64 * 1024;

type FeedJobStatus = { status: StatusDto } | { storyKey: StoryKey };

export type FeedJob = FeedJobStatus & { followerAliases: string[] };

export function readFeedWriteCapacity(): number {
  const capacity = Number(process.env.FEED_WRITE_CAPACITY);
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 99) {
    throw new Error("FEED_WRITE_CAPACITY must be an integer between 1 and 99");
  }
  return capacity;
}

export function writeUnitsPerFeedWorker(capacity: number): number {
  return (capacity * FEED_CAPACITY_TARGET) / FEED_JOB_CONCURRENCY;
}

export function feedJobSize(capacity: number): number {
  const recipients = Math.floor(writeUnitsPerFeedWorker(capacity) * TARGET_JOB_SECONDS);
  return Math.min(MAX_JOB_RECIPIENTS, Math.max(1, recipients));
}

export function feedJobStatus(status: StatusDto, storyKey: StoryKey): FeedJobStatus {
  const serialized = JSON.stringify(status);
  // Reserve space for recipient aliases and keep unsupported SQS characters
  // in DynamoDB. The feed writer can retrieve these snapshots by story key.
  if (
    Buffer.byteLength(serialized) > MAX_INLINE_STATUS_BYTES ||
    /[\uFFFE\uFFFF]/.test(serialized)
  ) {
    return { storyKey };
  }
  return { status };
}

export function parseStoryKey(input: unknown): StoryKey {
  const message = input as { authorAlias?: unknown; timestamp?: unknown } | null;
  // DynamoDB stream keys represent numeric values as strings.
  const value = message?.timestamp;
  const timestamp = typeof value === "string" && /^\d{1,16}$/.test(value)
    ? Number(value)
    : value;

  if (
    !isAlias(message?.authorAlias) ||
    typeof timestamp !== "number" ||
    !Number.isSafeInteger(timestamp) ||
    timestamp < 0
  ) {
    throw new Error("Invalid story key in feed queue");
  }
  return { authorAlias: message.authorAlias, timestamp };
}

export function parseFeedJob(body: string): FeedJob {
  const message = JSON.parse(body) as {
    followerAliases?: unknown;
    status?: unknown;
    storyKey?: unknown;
  } | null;
  const aliases = message?.followerAliases;
  if (
    !Array.isArray(aliases) ||
    aliases.length === 0 ||
    aliases.length > MAX_JOB_RECIPIENTS ||
    !aliases.every(isAlias)
  ) {
    throw new Error("Invalid followers in feed job");
  }

  const followerAliases = [...new Set(aliases)];
  if (message?.status === undefined) {
    return { followerAliases, storyKey: parseStoryKey(message?.storyKey) };
  }
  const status = message.status as Partial<StatusDto> | null;
  const user = status?.user;
  if (
    typeof status?.post !== "string" ||
    !isAlias(user?.alias) ||
    typeof user.firstName !== "string" ||
    typeof user.lastName !== "string" ||
    typeof user.imageUrl !== "string" ||
    typeof status.timestamp !== "number" ||
    !Number.isSafeInteger(status.timestamp) ||
    status.timestamp < 0
  ) {
    throw new Error("Invalid status in feed job");
  }
  return { followerAliases, status: { post: status.post, user, timestamp: status.timestamp } };
}

export async function processFeedQueueRecords(
  event: SQSEvent,
  processBody: (body: string) => Promise<void>,
): Promise<SQSBatchResponse> {
  const batchItemFailures: SQSBatchResponse["batchItemFailures"] = [];
  for (const record of event.Records) {
    try {
      await processBody(record.body);
    } catch (error) {
      console.error("Feed queue record failed", {
        messageId: record.messageId,
        errorType: error instanceof Error ? error.name : "UnknownError",
      });
      batchItemFailures.push({ itemIdentifier: record.messageId });
    }
  }
  return { batchItemFailures };
}

function isAlias(value: unknown): value is string {
  return typeof value === "string" && /^@[A-Za-z0-9]+$/.test(value);
}
