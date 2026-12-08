// AI-assisted: see AI-ATTRIBUTION.md

import { DescribeTableCommand, UpdateTableCommand } from "@aws-sdk/client-dynamodb";
import type { ProvisionedThroughputDescription, TableDescription } from "@aws-sdk/client-dynamodb";
import type { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import { waitFor } from "../util/waitFor";

export interface SeedTarget {
  region: string;
  usersTable: string;
  followsTable: string;
  followerIndex: string;
}

export interface Capacity {
  ReadCapacityUnits: number;
  WriteCapacityUnits: number;
}

export interface SeedCapacity {
  tableIds: { users: string; follows: string };
  users: Capacity;
  follows: Capacity;
  followerIndex: Capacity;
}

const CAPACITY_UPDATE_TIMEOUT_MS = 240_000;

export function isCapacity(value: Partial<Capacity> | undefined): value is Capacity {
  const { ReadCapacityUnits: reads, WriteCapacityUnits: writes } = value ?? {};
  return typeof reads === "number" && Number.isSafeInteger(reads) && reads > 0 &&
    typeof writes === "number" && Number.isSafeInteger(writes) && writes > 0;
}

function readCapacity(value: ProvisionedThroughputDescription | undefined): Capacity {
  if (!isCapacity(value)) throw new Error("The seed target must use provisioned capacity");
  return {
    ReadCapacityUnits: value.ReadCapacityUnits,
    WriteCapacityUnits: value.WriteCapacityUnits,
  };
}

function sameCapacity(current: Capacity, desired: Capacity): boolean {
  return current.ReadCapacityUnits === desired.ReadCapacityUnits &&
    current.WriteCapacityUnits === desired.WriteCapacityUnits;
}

async function waitForActiveTable(
  client: DynamoDBDocumentClient,
  tableName: string,
  indexName?: string,
  desired?: Capacity,
): Promise<TableDescription> {
  let activeTable: TableDescription | undefined;
  await waitFor(`${tableName}${indexName ? `/${indexName}` : ""} to be active`, async () => {
    const { Table } = await client.send(new DescribeTableCommand({ TableName: tableName }));
    if (!Table?.TableId || Table.BillingModeSummary?.BillingMode === "PAY_PER_REQUEST") {
      throw new Error(`${tableName} must be an existing provisioned DynamoDB table`);
    }
    const index = indexName
      ? Table.GlobalSecondaryIndexes?.find(({ IndexName }) => IndexName === indexName)
      : undefined;
    if (indexName && !index) throw new Error(`${tableName} is missing GSI ${indexName}`);
    if (Table.TableStatus !== "ACTIVE" || (index && index.IndexStatus !== "ACTIVE")) {
      return false;
    }
    const throughput = index ? index.ProvisionedThroughput : Table.ProvisionedThroughput;
    if (desired && !sameCapacity(readCapacity(throughput), desired)) return false;
    activeTable = Table;
    return true;
  }, CAPACITY_UPDATE_TIMEOUT_MS, 2_000);
  return activeTable!;
}

export async function captureSeedCapacity(
  client: DynamoDBDocumentClient,
  target: SeedTarget,
): Promise<SeedCapacity> {
  const [users, follows] = await Promise.all([
    waitForActiveTable(client, target.usersTable),
    waitForActiveTable(client, target.followsTable, target.followerIndex),
  ]);
  const index = follows.GlobalSecondaryIndexes?.find(
    ({ IndexName }) => IndexName === target.followerIndex,
  );
  return {
    tableIds: { users: users.TableId!, follows: follows.TableId! },
    users: readCapacity(users.ProvisionedThroughput),
    follows: readCapacity(follows.ProvisionedThroughput),
    followerIndex: readCapacity(index?.ProvisionedThroughput),
  };
}

export function boostedSeedCapacity(original: SeedCapacity): SeedCapacity {
  return {
    tableIds: original.tableIds,
    users: { ...original.users, WriteCapacityUnits: Math.max(200, original.users.WriteCapacityUnits) },
    follows: { ...original.follows, WriteCapacityUnits: Math.max(200, original.follows.WriteCapacityUnits) },
    followerIndex: {
      ReadCapacityUnits: Math.max(25, original.followerIndex.ReadCapacityUnits),
      WriteCapacityUnits: Math.max(200, original.followerIndex.WriteCapacityUnits),
    },
  };
}

export async function applySeedCapacity(
  client: DynamoDBDocumentClient,
  target: SeedTarget,
  desired: SeedCapacity,
): Promise<void> {
  const resources = [
    { name: target.usersTable, id: desired.tableIds.users, capacity: desired.users },
    { name: target.followsTable, id: desired.tableIds.follows, capacity: desired.follows },
    {
      name: target.followsTable,
      id: desired.tableIds.follows,
      capacity: desired.followerIndex,
      indexName: target.followerIndex,
    },
  ];
  const failures: string[] = [];
  for (const { name, id, capacity, indexName } of resources) {
    try {
      const table = await waitForActiveTable(client, name, indexName);
      if (table.TableId !== id) throw new Error("The table no longer matches the seed manifest");
      const index = table.GlobalSecondaryIndexes?.find(({ IndexName }) => IndexName === indexName);
      const current = readCapacity(index ? index.ProvisionedThroughput : table.ProvisionedThroughput);
      if (sameCapacity(current, capacity)) continue;

      await client.send(new UpdateTableCommand(indexName
        ? {
            TableName: name,
            GlobalSecondaryIndexUpdates: [
              { Update: { IndexName: indexName, ProvisionedThroughput: capacity } },
            ],
          }
        : { TableName: name, ProvisionedThroughput: capacity },
      ));
      await waitForActiveTable(client, name, indexName, capacity);
    } catch (error) {
      const location = indexName ? `${name}/${indexName}` : name;
      failures.push(`${location}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (failures.length > 0) throw new Error(`Could not set seed capacity\n${failures.join("\n")}`);
}
