// AI-assisted: see AI-ATTRIBUTION.md

import { SendMessageBatchCommand, SQSClient } from "@aws-sdk/client-sqs";
import type { SendMessageBatchRequestEntry } from "@aws-sdk/client-sqs";
import { setTimeout as sleep } from "node:timers/promises";
import type { FeedJob } from "./FeedQueue";

const MAX_BATCH_MESSAGES = 10;
const MAX_BATCH_BYTES = 1024 * 1024;
const MAX_SEND_ATTEMPTS = 4;
const sqsClient = new SQSClient({});

export async function sendFeedJobs(
  queueUrl: string,
  jobs: FeedJob[],
  client: SQSClient = sqsClient,
): Promise<void> {
  let entries: SendMessageBatchRequestEntry[] = [];
  let batchBytes = 0;
  for (const [index, job] of jobs.entries()) {
    const body = JSON.stringify(job);
    const bytes = Buffer.byteLength(body);
    if (bytes > MAX_BATCH_BYTES) {
      throw new Error("Feed job exceeds the SQS message size limit");
    }
    if (entries.length === MAX_BATCH_MESSAGES || batchBytes + bytes > MAX_BATCH_BYTES) {
      await sendBatch(client, queueUrl, entries);
      entries = [];
      batchBytes = 0;
    }
    entries.push({
      Id: String(index),
      MessageBody: body,
      MessageGroupId: "feed-writes",
    });
    batchBytes += bytes;
  }
  if (entries.length > 0) await sendBatch(client, queueUrl, entries);
}

async function sendBatch(
  client: SQSClient,
  queueUrl: string,
  entries: SendMessageBatchRequestEntry[],
): Promise<void> {
  let pending = entries;
  for (let attempt = 0; attempt < MAX_SEND_ATTEMPTS; attempt++) {
    const result = await client.send(
      new SendMessageBatchCommand({ QueueUrl: queueUrl, Entries: pending }),
    );
    const failures = result.Failed ?? [];
    if (failures.length === 0) return;
    if (failures.some(({ SenderFault }) => SenderFault)) {
      throw new Error("SQS rejected a feed job");
    }
    const failedIds = new Set(failures.map(({ Id }) => Id));
    pending = pending.filter(({ Id }) => failedIds.has(Id));
    if (attempt + 1 < MAX_SEND_ATTEMPTS) {
      await sleep(25 * 2 ** attempt);
    }
  }
  throw new Error(`SQS did not accept ${pending.length} feed jobs after retries`);
}
