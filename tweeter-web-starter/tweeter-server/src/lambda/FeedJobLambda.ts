// AI-assisted: see AI-ATTRIBUTION.md

import type { SQSBatchResponse, SQSEvent } from "aws-lambda";
import type { FeedDao } from "../dao/FeedDao";
import type { StoryDao } from "../dao/StoryDao";
import { AwsDaoFactory } from "../dao/aws";
import {
  parseFeedJob,
  processFeedQueueRecords,
  readFeedWriteCapacity,
  writeUnitsPerFeedWorker,
} from "./FeedQueue";

const daoFactory = new AwsDaoFactory();

export function processFeedJobs(
  event: SQSEvent,
  feeds: Pick<FeedDao, "addStatusToFeeds">,
  stories: Pick<StoryDao, "getStatuses">,
  capacity: number,
): Promise<SQSBatchResponse> {
  const writeRate = writeUnitsPerFeedWorker(capacity);
  return processFeedQueueRecords(event, async (body) => {
    const job = parseFeedJob(body);
    const status = "status" in job
      ? job.status
      : (await stories.getStatuses([job.storyKey]))[0];

    await feeds.addStatusToFeeds(job.followerAliases, status, writeRate);
    console.info(JSON.stringify({
      event: "Feed job completed",
      authorAlias: status.user.alias,
      timestamp: status.timestamp,
      firstFollowerAlias: job.followerAliases[0],
      recipientCount: job.followerAliases.length,
    }));
  });
}

export function handler(event: SQSEvent): Promise<SQSBatchResponse> {
  return processFeedJobs(
    event,
    daoFactory.createFeedDao(),
    daoFactory.createStoryDao(),
    readFeedWriteCapacity(),
  );
}
