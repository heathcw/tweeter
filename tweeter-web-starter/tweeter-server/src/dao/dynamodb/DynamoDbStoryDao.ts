// AI-assisted: see AI-ATTRIBUTION.md

import {
  BatchGetCommand,
  DynamoDBDocumentClient,
  PutCommand,
  QueryCommand,
} from "@aws-sdk/lib-dynamodb";
import { StatusDto } from "tweeter-shared";
import { StoryDao, StoryKey } from "../StoryDao";
import { DaoPage } from "../PersistenceTypes";
import { documentClient } from "./DynamoDbClient";
import { StoryItem, toStoryItem } from "./DynamoDbItems";
import { tableNames } from "./PersistenceConfig";

const MAX_BATCH_GET_SIZE = 100;
const MAX_BATCH_GET_ATTEMPTS = 8;

function storyKeyId({ authorAlias, timestamp }: StoryKey): string {
  return JSON.stringify([authorAlias, timestamp]);
}

export class DynamoDbStoryDao implements StoryDao {
  public constructor(
    private readonly client: DynamoDBDocumentClient = documentClient,
  ) {}

  public async putStatus(status: StatusDto): Promise<void> {
    await this.client.send(
      new PutCommand({
        TableName: tableNames.stories,
        Item: toStoryItem(status),
        ConditionExpression:
          "attribute_not_exists(#authorAlias) AND attribute_not_exists(#timestamp)",
        ExpressionAttributeNames: {
          "#authorAlias": "authorAlias",
          "#timestamp": "timestamp",
        },
      }),
    );
  }

  public async getStatuses(keys: StoryKey[]): Promise<StatusDto[]> {
    const keysById = new Map(keys.map((key) => [storyKeyId(key), key]));
    const uniqueKeys = [...keysById.values()];
    const statusesByKey = new Map<string, StatusDto>();

    for (let start = 0; start < uniqueKeys.length; start += MAX_BATCH_GET_SIZE) {
      const batch = uniqueKeys.slice(start, start + MAX_BATCH_GET_SIZE);
      for (const item of await this.getStatusBatch(batch)) {
        statusesByKey.set(storyKeyId(item), item.status);
      }
    }

    return keys.map((key) => {
      const status = statusesByKey.get(storyKeyId(key));
      if (!status) {
        throw new Error("A referenced story status does not exist");
      }
      return status;
    });
  }

  private async getStatusBatch(keys: StoryKey[]): Promise<StoryItem[]> {
    const tableName = tableNames.stories;
    const items: StoryItem[] = [];
    let pendingKeys = keys;

    for (let attempt = 0; attempt < MAX_BATCH_GET_ATTEMPTS; attempt++) {
      const response = await this.client.send(
        new BatchGetCommand({
          RequestItems: {
            [tableName]: { Keys: pendingKeys, ConsistentRead: true },
          },
        }),
      );
      items.push(...((response.Responses?.[tableName] ?? []) as StoryItem[]));
      pendingKeys = (
        response.UnprocessedKeys?.[tableName]?.Keys ?? []
      ) as StoryKey[];
      if (pendingKeys.length === 0) {
        return items;
      }
      if (attempt + 1 < MAX_BATCH_GET_ATTEMPTS) {
        await new Promise((resolve) => setTimeout(resolve, 25 * 2 ** attempt));
      }
    }

    throw new Error(
      `DynamoDB did not process ${pendingKeys.length} story keys after retries`,
    );
  }

  public async getStory(
    authorAlias: string,
    pageSize: number,
    lastTimestamp: number | null,
  ): Promise<DaoPage<StatusDto>> {
    this.validatePageSize(pageSize);
    if (
      lastTimestamp !== null &&
      (!Number.isFinite(lastTimestamp) || lastTimestamp < 0)
    ) {
      throw new RangeError(
        "Last timestamp must be a non-negative finite number",
      );
    }

    const response = await this.client.send(
      new QueryCommand({
        TableName: tableNames.stories,
        KeyConditionExpression: "#authorAlias = :authorAlias",
        ExpressionAttributeNames: {
          "#authorAlias": "authorAlias",
        },
        ExpressionAttributeValues: {
          ":authorAlias": authorAlias,
        },
        ExclusiveStartKey:
          lastTimestamp === null
            ? undefined
            : {
                authorAlias,
                timestamp: lastTimestamp,
              },
        Limit: pageSize + 1,
        ScanIndexForward: false,
        ConsistentRead: true,
      }),
    );

    const statuses =
      (response.Items as StoryItem[] | undefined)?.map(
        (item) => item.status,
      ) ?? [];
    return {
      items: statuses.slice(0, pageSize),
      hasMore: statuses.length > pageSize,
    };
  }

  private validatePageSize(pageSize: number): void {
    if (!Number.isInteger(pageSize) || pageSize < 1) {
      throw new RangeError("Page size must be a positive integer");
    }
  }
}
