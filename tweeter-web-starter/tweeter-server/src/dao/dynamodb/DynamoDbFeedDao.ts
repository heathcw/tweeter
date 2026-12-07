// AI-assisted: see AI-ATTRIBUTION.md

import {
  BatchWriteCommand,
  BatchWriteCommandInput,
  DynamoDBDocumentClient,
  QueryCommand,
} from "@aws-sdk/lib-dynamodb";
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
  ): Promise<void> {
    const uniqueAliases = [...new Set(ownerAliases)];
    const tableName = tableNames.feeds;

    for (
      let start = 0;
      start < uniqueAliases.length;
      start += MAX_BATCH_WRITE_SIZE
    ) {
      let pendingRequests: BatchWriteRequest[] = uniqueAliases
        .slice(start, start + MAX_BATCH_WRITE_SIZE)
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
        const response = await this.client.send(
          new BatchWriteCommand({
            RequestItems: {
              [tableName]: pendingRequests,
            },
          }),
        );
        pendingRequests =
          response.UnprocessedItems?.[tableName] ?? [];

        if (
          pendingRequests.length > 0 &&
          attempt + 1 < MAX_BATCH_WRITE_ATTEMPTS
        ) {
          await this.retryDelay(attempt);
        }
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

  private async retryDelay(attempt: number): Promise<void> {
    const delayMilliseconds = 25 * 2 ** attempt;
    await new Promise((resolve) => setTimeout(resolve, delayMilliseconds));
  }
}
