// AI-assisted: see AI-ATTRIBUTION.md

import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import type { QueryCommandInput } from "@aws-sdk/lib-dynamodb";
import { FollowDao } from "../FollowDao";
import { DaoPage, UserRecord } from "../PersistenceTypes";
import { UserDao } from "../UserDao";
import { documentClient } from "./DynamoDbClient";
import {
  FollowItem,
  fromUserItem,
  toUserItem,
  UserItem,
} from "./DynamoDbItems";
import {
  followeeIndexName,
  tableNames,
} from "./PersistenceConfig";
import {
  conditionalWrite,
  MAX_BATCH_GET_SIZE,
  readBatch,
  toDaoPage,
  validatePageSize,
} from "./dynamoDbOperations";

const FOLLOWER_COUNT = "followerCount";
const FOLLOWEE_COUNT = "followeeCount";
const MAX_UNPROCESSED_RETRIES = 5;

/**
 * Owns both Users and Follows persistence. Follow transactions update user
 * counters atomically, so the factory exposes this single DAO instance through
 * the separate UserDao and FollowDao service interfaces.
 */
export class DynamoDbUserFollowDao implements FollowDao, UserDao {
  public constructor(
    private readonly client: DynamoDBDocumentClient = documentClient,
  ) {}

  public async createUser(user: UserRecord): Promise<boolean> {
    return conditionalWrite(() =>
      this.client.send(new PutCommand({
        TableName: tableNames.users,
        Item: toUserItem(user),
        ConditionExpression: "attribute_not_exists(#alias)",
        ExpressionAttributeNames: { "#alias": "alias" },
      })),
    );
  }

  public async getUser(alias: string): Promise<UserRecord | null> {
    const response = await this.client.send(
      new GetCommand({
        TableName: tableNames.users,
        Key: { alias },
        ConsistentRead: true,
      }),
    );
    return response.Item ? fromUserItem(response.Item as UserItem) : null;
  }

  public async deleteUser(alias: string): Promise<void> {
    await this.client.send(
      new DeleteCommand({
        TableName: tableNames.users,
        Key: { alias },
      }),
    );
  }

  public async getUsers(aliases: string[]): Promise<UserRecord[]> {
    if (aliases.length === 0) return [];

    const uniqueAliases = [...new Set(aliases)];
    const recordsByAlias = new Map<string, UserRecord>();
    for (
      let start = 0;
      start < uniqueAliases.length;
      start += MAX_BATCH_GET_SIZE
    ) {
      const keys = uniqueAliases
        .slice(start, start + MAX_BATCH_GET_SIZE)
        .map((alias) => ({ alias }));
      const items = await readBatch<UserItem>(
        this.client, tableNames.users, keys, MAX_UNPROCESSED_RETRIES, "user",
      );
      for (const item of items) {
        recordsByAlias.set(item.alias, fromUserItem(item));
      }
    }

    return aliases.flatMap((alias) => {
      const record = recordsByAlias.get(alias);
      return record ? [record] : [];
    });
  }

  public async createFollow(
    followerAlias: string,
    followeeAlias: string,
  ): Promise<boolean> {
    if (await this.isFollower(followerAlias, followeeAlias)) {
      return false;
    }

    try {
      await this.client.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Put: {
                TableName: tableNames.follows,
                Item: { followerAlias, followeeAlias } satisfies FollowItem,
                ConditionExpression:
                  "attribute_not_exists(#followerAlias) AND attribute_not_exists(#followeeAlias)",
                ExpressionAttributeNames: {
                  "#followerAlias": "followerAlias",
                  "#followeeAlias": "followeeAlias",
                },
              },
            },
            this.changeUserCount(followerAlias, FOLLOWEE_COUNT, 1),
            this.changeUserCount(followeeAlias, FOLLOWER_COUNT, 1),
          ],
        }),
      );
      return true;
    } catch (error) {
      if (
        this.isTransactionCanceled(error) &&
        (await this.isFollower(followerAlias, followeeAlias))
      ) {
        return false;
      }
      throw error;
    }
  }

  public async deleteFollow(
    followerAlias: string,
    followeeAlias: string,
  ): Promise<boolean> {
    if (!(await this.isFollower(followerAlias, followeeAlias))) {
      return false;
    }

    try {
      await this.client.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Delete: {
                TableName: tableNames.follows,
                Key: { followerAlias, followeeAlias },
                ConditionExpression:
                  "attribute_exists(#followerAlias) AND attribute_exists(#followeeAlias)",
                ExpressionAttributeNames: {
                  "#followerAlias": "followerAlias",
                  "#followeeAlias": "followeeAlias",
                },
              },
            },
            this.changeUserCount(followerAlias, FOLLOWEE_COUNT, -1),
            this.changeUserCount(followeeAlias, FOLLOWER_COUNT, -1),
          ],
        }),
      );
      return true;
    } catch (error) {
      if (
        this.isTransactionCanceled(error) &&
        !(await this.isFollower(followerAlias, followeeAlias))
      ) {
        return false;
      }
      throw error;
    }
  }

  public async isFollower(
    followerAlias: string,
    followeeAlias: string,
  ): Promise<boolean> {
    const response = await this.client.send(
      new GetCommand({
        TableName: tableNames.follows,
        Key: { followerAlias, followeeAlias },
        ConsistentRead: true,
      }),
    );
    return response.Item != null;
  }

  public async getFollowers(
    followeeAlias: string,
    pageSize: number,
    lastFollowerAlias: string | null,
  ): Promise<DaoPage<string>> {
    return this.getFollowPage(
      "followeeAlias", followeeAlias, "followerAlias", pageSize, lastFollowerAlias,
    );
  }

  public async getFollowees(
    followerAlias: string,
    pageSize: number,
    lastFolloweeAlias: string | null,
  ): Promise<DaoPage<string>> {
    return this.getFollowPage(
      "followerAlias", followerAlias, "followeeAlias", pageSize, lastFolloweeAlias,
    );
  }

  public async *getFollowerAliasPages(
    followeeAlias: string,
    pageSize?: number,
  ): AsyncGenerator<string[]> {
    if (pageSize !== undefined) validatePageSize(pageSize);
    let lastEvaluatedKey: QueryCommandInput["ExclusiveStartKey"];

    do {
      const response = await this.queryFollows("followeeAlias", followeeAlias, {
        ExclusiveStartKey: lastEvaluatedKey,
        Limit: pageSize,
        ProjectionExpression: "followerAlias",
      });
      yield ((response.Items ?? []) as FollowItem[]).map((item) => item.followerAlias);
      lastEvaluatedKey = response.LastEvaluatedKey;
    } while (lastEvaluatedKey != null);
  }

  private async getFollowPage(
    partition: keyof FollowItem,
    alias: string,
    sort: keyof FollowItem,
    pageSize: number,
    lastAlias: string | null,
  ): Promise<DaoPage<string>> {
    validatePageSize(pageSize);
    const response = await this.queryFollows(partition, alias, {
      ExclusiveStartKey: lastAlias ? { [partition]: alias, [sort]: lastAlias } : undefined,
      Limit: pageSize + 1,
    });
    const items = (response.Items ?? []) as FollowItem[];
    return toDaoPage(items.map((item) => item[sort]), pageSize);
  }

  private queryFollows(
    partition: keyof FollowItem,
    alias: string,
    options: Pick<QueryCommandInput, "ExclusiveStartKey" | "Limit" | "ProjectionExpression">,
  ) {
    return this.client.send(
      new QueryCommand({
        TableName: tableNames.follows,
        ...(partition === "followeeAlias"
          ? { IndexName: followeeIndexName }
          : { ConsistentRead: true }),
        KeyConditionExpression: "#alias = :alias",
        ExpressionAttributeNames: { "#alias": partition },
        ExpressionAttributeValues: { ":alias": alias },
        ScanIndexForward: true,
        ...options,
      }),
    );
  }

  private changeUserCount(
    alias: string,
    countAttribute: string,
    amount: 1 | -1,
  ): NonNullable<
    ConstructorParameters<typeof TransactWriteCommand>[0]["TransactItems"]
  >[number] {
    const decreasing = amount === -1;
    return {
      Update: {
        TableName: tableNames.users,
        Key: { alias },
        UpdateExpression: decreasing ? "ADD #count :minusOne" : "ADD #count :one",
        ConditionExpression: decreasing
          ? "attribute_exists(#alias) AND #count >= :one"
          : "attribute_exists(#alias)",
        ExpressionAttributeNames: { "#alias": "alias", "#count": countAttribute },
        ExpressionAttributeValues: decreasing
          ? { ":minusOne": -1, ":one": 1 }
          : { ":one": 1 },
      },
    };
  }

  private isTransactionCanceled(error: unknown): boolean {
    return (
      error instanceof Error &&
      error.name === "TransactionCanceledException"
    );
  }
}
