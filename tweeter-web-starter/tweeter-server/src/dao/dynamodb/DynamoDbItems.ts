// AI-assisted: see AI-ATTRIBUTION.md

import { StatusDto } from "tweeter-shared";
import { AuthTokenRecord, UserRecord } from "../PersistenceTypes";
import { StoryKey } from "../StoryDao";

const BYTES_PER_WRITE_UNIT = 1024;
const MAP_OVERHEAD_BYTES = 3;
const MAP_MEMBER_OVERHEAD_BYTES = 1;

export interface UserItem {
  alias: string;
  firstName: string;
  lastName: string;
  imageUrl: string;
  passwordHash: string;
  followerCount: number;
  followeeCount: number;
}

export interface AuthTokenItem {
  token: string;
  userAlias: string;
  createdAt: number;
  lastUsedAt: number;
  expiresAt: number;
  /** DynamoDB TTL expects epoch seconds and removes expired items eventually. */
  cleanupAt: number;
}

export interface FollowItem {
  followerAlias: string;
  followeeAlias: string;
}

export interface StoryItem extends StoryKey {
  status: StatusDto;
}

export interface FeedItem {
  ownerAlias: string;
  feedSortKey: string;
  /** Rows without a snapshot refer to the story key encoded in feedSortKey. */
  status?: StatusDto;
}

export function toUserItem(record: UserRecord): UserItem {
  return {
    alias: record.alias,
    firstName: record.firstName,
    lastName: record.lastName,
    imageUrl: record.imageUrl,
    passwordHash: record.passwordHash,
    followerCount: record.followerCount,
    followeeCount: record.followeeCount,
  };
}

export function fromUserItem(item: UserItem): UserRecord {
  return {
    alias: item.alias,
    firstName: item.firstName,
    lastName: item.lastName,
    imageUrl: item.imageUrl,
    passwordHash: item.passwordHash,
    followerCount: item.followerCount,
    followeeCount: item.followeeCount,
  };
}

export function toAuthTokenItem(record: AuthTokenRecord): AuthTokenItem {
  return {
    ...record,
    cleanupAt: Math.floor(record.expiresAt / 1000),
  };
}

export function fromAuthTokenItem(item: AuthTokenItem): AuthTokenRecord {
  return {
    token: item.token,
    userAlias: item.userAlias,
    createdAt: item.createdAt,
    lastUsedAt: item.lastUsedAt,
    expiresAt: item.expiresAt,
  };
}

export function toStoryItem(status: StatusDto): StoryItem {
  return {
    authorAlias: status.user.alias,
    timestamp: status.timestamp,
    status,
  };
}

export function toFeedItem(
  ownerAlias: string,
  status: StatusDto,
): FeedItem {
  const keys = {
    ownerAlias,
    feedSortKey: makeFeedSortKey(status),
  };
  const keyBytes = Object.entries(keys).reduce(
    (bytes, [name, value]) => bytes + stringAttributeBytes(name, value),
    0,
  );

  return keyBytes + snapshotBytes(status) <= BYTES_PER_WRITE_UNIT
    ? { ...keys, status }
    : keys;
}

function snapshotBytes(status: StatusDto): number {
  const userFieldsBytes = Object.entries(status.user).reduce(
    (bytes, [name, value]) =>
      bytes + stringAttributeBytes(name, value) + MAP_MEMBER_OVERHEAD_BYTES,
    0,
  );
  const timestampBytes = Math.ceil(String(status.timestamp).length / 2) + 1;

  // Count the status and user maps, including each member in both maps.
  return (
    Buffer.byteLength("status") +
    MAP_OVERHEAD_BYTES +
    stringAttributeBytes("post", status.post) +
    Buffer.byteLength("timestamp") +
    timestampBytes +
    Buffer.byteLength("user") +
    MAP_OVERHEAD_BYTES +
    userFieldsBytes +
    3 * MAP_MEMBER_OVERHEAD_BYTES
  );
}

function stringAttributeBytes(name: string, value: string): number {
  return Buffer.byteLength(name) + Buffer.byteLength(value);
}

/**
 * A fixed-width timestamp preserves chronological ordering as a DynamoDB string
 * sort key. The author alias provides a deterministic tie-breaker.
 */
export function makeFeedSortKey(status: StatusDto): string {
  const timestamp = status.timestamp.toString().padStart(16, "0");
  return `${timestamp}#${status.user.alias}`;
}

export function storyKeyFromFeedSortKey(feedSortKey: string): StoryKey {
  const keyParts = /^(\d{16})#(.+)$/.exec(feedSortKey);
  if (!keyParts || !Number.isSafeInteger(Number(keyParts[1]))) {
    throw new Error("Stored feed contains an invalid status key");
  }
  const [, timestamp, authorAlias] = keyParts;
  return { authorAlias, timestamp: Number(timestamp) };
}
