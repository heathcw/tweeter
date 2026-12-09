// AI-assisted: see AI-ATTRIBUTION.md

import type { SQSBatchResponse, SQSEvent } from "aws-lambda";
import type { FollowDao } from "../dao/FollowDao";
import type { StoryDao } from "../dao/StoryDao";
import { AwsDaoFactory } from "../dao/aws";
import type { FeedJob } from "./FeedQueue";
import {
  feedJobSize,
  feedJobStatus,
  MAX_JOB_RECIPIENT_BYTES,
  parseStoryKey,
  processFeedQueueRecords,
  readFeedWriteCapacity,
} from "./FeedQueue";
import { sendFeedJobs } from "./SendFeedJobs";

const FOLLOWER_PAGE_SIZE = 1000;
const daoFactory = new AwsDaoFactory();

export function processPostedStatuses(
  event: SQSEvent,
  follows: Pick<FollowDao, "getFollowerAliasPages">,
  stories: Pick<StoryDao, "getStatuses">,
  publish: (jobs: FeedJob[]) => Promise<void>,
  capacity: number,
): Promise<SQSBatchResponse> {
  const jobSize = feedJobSize(capacity);
  return processFeedQueueRecords(event, async (body) => {
    const storyKey = parseStoryKey(JSON.parse(body));
    const [status] = await stories.getStatuses([storyKey]);
    const jobStatus = feedJobStatus(status, storyKey);
    const pages = follows.getFollowerAliasPages(storyKey.authorAlias, FOLLOWER_PAGE_SIZE);
    let recipients: string[] = [];
    let recipientBytes = 0;
    for await (const page of pages) {
      const jobs: FeedJob[] = [];
      for (const alias of page) {
        if (alias === storyKey.authorAlias) continue;
        const bytes = Buffer.byteLength(JSON.stringify(alias)) + 1;
        if (recipients.length === jobSize || recipientBytes + bytes > MAX_JOB_RECIPIENT_BYTES) {
          jobs.push({ ...jobStatus, followerAliases: recipients });
          recipients = [];
          recipientBytes = 0;
        }
        recipients.push(alias);
        recipientBytes += bytes;
      }
      if (jobs.length > 0) await publish(jobs);
    }
    if (recipients.length > 0) {
      await publish([{ ...jobStatus, followerAliases: recipients }]);
    }
  });
}

export function handler(event: SQSEvent): Promise<SQSBatchResponse> {
  const queueUrl = process.env.FEED_JOB_QUEUE_URL;
  if (!queueUrl) throw new Error("Missing FEED_JOB_QUEUE_URL");
  return processPostedStatuses(
    event,
    daoFactory.createFollowDao(),
    daoFactory.createStoryDao(),
    (jobs) => sendFeedJobs(queueUrl, jobs),
    readFeedWriteCapacity(),
  );
}
