// AI-assisted: see AI-ATTRIBUTION.md

import {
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
import { MAX_BATCH_GET_SIZE, readBatch, toDaoPage, validatePageSize } from "./dynamoDbOperations";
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
      const items = await readBatch<StoryItem>(
        this.client, tableNames.stories, batch, MAX_BATCH_GET_ATTEMPTS, "story",
      );
      for (const item of items) {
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

  public async getStory(
    authorAlias: string,
    pageSize: number,
    lastTimestamp: number | null,
  ): Promise<DaoPage<StatusDto>> {
    validatePageSize(pageSize);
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
    return toDaoPage(statuses, pageSize);
  }
}
