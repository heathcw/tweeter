// AI-assisted: see AI-ATTRIBUTION.md

import {
  BatchWriteCommand,
  BatchWriteCommandInput,
  DynamoDBDocumentClient,
  QueryCommand,
} from "@aws-sdk/lib-dynamodb";
import { setTimeout as sleep } from "node:timers/promises";
import { StatusDto } from "tweeter-shared";
import { FeedDao } from "../FeedDao";
import { DaoPage } from "../PersistenceTypes";
import { StoryDao } from "../StoryDao";
import { documentClient } from "./DynamoDbClient";
import {
  FeedItem,
  makeFeedSortKey,
  storyKeyFromFeedSortKey,
  toFeedItem,
} from "./DynamoDbItems";
import { tableNames } from "./PersistenceConfig";

const MAX_BATCH_WRITE_SIZE = 25;
const MAX_BATCH_WRITE_ATTEMPTS = 9;
type BatchWriteRequest = NonNullable<
  BatchWriteCommandInput["RequestItems"]
>[string][number];

export class DynamoDbFeedDao implements FeedDao {
  public constructor(
    private readonly storyDao: StoryDao,
    private readonly client: DynamoDBDocumentClient = documentClient,
  ) {}

  public async addStatusToFeeds(
    ownerAliases: string[],
    status: StatusDto,
    writeUnitsPerSecond?: number,
  ): Promise<void> {
    if (
      writeUnitsPerSecond !== undefined &&
      (!Number.isFinite(writeUnitsPerSecond) || writeUnitsPerSecond <= 0)
    ) {
      throw new RangeError("The feed write rate must be positive and finite");
    }

    const uniqueAliases = [...new Set(ownerAliases)];
    const tableName = tableNames.feeds;
    const batchSize = writeUnitsPerSecond === undefined
      ? MAX_BATCH_WRITE_SIZE
      : Math.min(MAX_BATCH_WRITE_SIZE, Math.max(1, Math.floor(writeUnitsPerSecond)));

    for (
      let start = 0;
      start < uniqueAliases.length;
      start += batchSize
    ) {
      let pendingRequests: BatchWriteRequest[] = uniqueAliases
        .slice(start, start + batchSize)
        .map((ownerAlias) => ({
          PutRequest: {
            Item: toFeedItem(ownerAlias, status),
          },
        }));

      for (
        let attempt = 0;
        pendingRequests.length > 0 &&
        attempt < MAX_BATCH_WRITE_ATTEMPTS;
        attempt++
      ) {
        const batchStarted = performance.now();
        const attemptedWrites = pendingRequests.length;
        const response = await this.client.send(
          new BatchWriteCommand({
            RequestItems: {
              [tableName]: pendingRequests,
            },
            ReturnConsumedCapacity:
              writeUnitsPerSecond === undefined ? undefined : "TOTAL",
          }),
        );
        pendingRequests =
          response.UnprocessedItems?.[tableName] ?? [];

        const retryDelay =
          pendingRequests.length > 0 && attempt + 1 < MAX_BATCH_WRITE_ATTEMPTS
            ? 25 * 2 ** attempt
            : 0;
        const writeUnits = response.ConsumedCapacity?.[0]?.CapacityUnits
          ?? attemptedWrites - pendingRequests.length;
        // Keep the write interval even on the last batch so the next invocation
        // cannot immediately reuse the same concurrency slot's capacity.
        const pacingDelay = writeUnitsPerSecond === undefined
          ? 0
          : (1000 * writeUnits) / writeUnitsPerSecond -
            (performance.now() - batchStarted);
        const delay = Math.max(retryDelay, pacingDelay);
        if (delay > 0) await sleep(Math.ceil(delay));
      }

      if (pendingRequests.length > 0) {
        throw new Error(
          `DynamoDB did not process ${pendingRequests.length} feed writes after retries`,
        );
      }
    }
  }

  public async getFeed(
    ownerAlias: string,
    pageSize: number,
    lastStatus: StatusDto | null,
  ): Promise<DaoPage<StatusDto>> {
    this.validatePageSize(pageSize);

    const rows: FeedItem[] = [];
    const readLimit = pageSize + 1;
    let startKey: Record<string, unknown> | undefined = lastStatus === null
      ? undefined
      : { ownerAlias, feedSortKey: makeFeedSortKey(lastStatus) };

    do {
      const response = await this.client.send(
        new QueryCommand({
          TableName: tableNames.feeds,
          KeyConditionExpression: "#ownerAlias = :ownerAlias",
          ExpressionAttributeNames: {
            "#ownerAlias": "ownerAlias",
          },
          ExpressionAttributeValues: {
            ":ownerAlias": ownerAlias,
          },
          ExclusiveStartKey: startKey,
          Limit: readLimit - rows.length,
          ScanIndexForward: false,
          ConsistentRead: true,
        }),
      );
      rows.push(...((response.Items ?? []) as FeedItem[]));
      startKey = response.LastEvaluatedKey;
    } while (startKey && rows.length < readLimit);

    const page = rows.slice(0, pageSize);
    const storyKeys = page
      .filter((item) => item.status === undefined)
      .map((item) => storyKeyFromFeedSortKey(item.feedSortKey));
    const referencedStatuses = storyKeys.length === 0
      ? []
      : await this.storyDao.getStatuses(storyKeys);
    let storyIndex = 0;
    return {
      items: page.map((item) => item.status ?? referencedStatuses[storyIndex++]),
      hasMore: rows.length > pageSize,
    };
  }

  private validatePageSize(pageSize: number): void {
    if (!Number.isInteger(pageSize) || pageSize < 1) {
      throw new RangeError("Page size must be a positive integer");
    }
  }
}
