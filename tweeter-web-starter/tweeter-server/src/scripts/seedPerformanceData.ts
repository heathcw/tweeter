// AI-assisted: see AI-ATTRIBUTION.md

import { randomBytes } from "node:crypto";
import { mkdir, open, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { documentClient } from "../dao/dynamodb/DynamoDbClient";
import { awsRegion, followeeIndexName, tableNames } from "../dao/dynamodb/PersistenceConfig";
import { PasswordHasher } from "../service/PasswordHasher";
import type { SeedCapacity, SeedTarget } from "./performanceSeedCapacity";
import {
  applySeedCapacity,
  boostedSeedCapacity,
  captureSeedCapacity,
  isCapacity,
} from "./performanceSeedCapacity";
import type { SeedProgress } from "./performanceSeedRows";
import {
  PERFORMANCE_FOLLOWER_COUNT,
  SEED_BATCH_SIZE,
  seedAuthorAlias,
  seedFollowerAlias,
  seedPerformanceRows,
} from "./performanceSeedRows";

const SEED_DIRECTORY = resolve(__dirname, "..", "..", ".performance-seeds");
const RUN_ID_PATTERN = /^[0-9a-f]{16}$/;

interface SeedManifest {
  runId: string;
  target: SeedTarget;
  password: string;
  passwordHash: string;
  progress: SeedProgress;
  completed: boolean;
  originalCapacity: SeedCapacity;
  capacityNeedsRestoring: boolean;
}

function manifestPath(runId: string): string {
  return resolve(SEED_DIRECTORY, `${runId}.json`);
}

async function saveManifest(manifest: SeedManifest): Promise<void> {
  const target = manifestPath(manifest.runId);
  const temporary = `${target}.${randomBytes(6).toString("hex")}.tmp`;
  await writeFile(temporary, `${JSON.stringify(manifest, null, 2)}\n`, {
    flag: "wx",
    mode: 0o600,
  });
  await rename(temporary, target);
}

function validCheckpoint(value: number | undefined): boolean {
  return typeof value === "number" && Number.isInteger(value) &&
    value >= 0 && value <= PERFORMANCE_FOLLOWER_COUNT && value % SEED_BATCH_SIZE === 0;
}

async function loadManifest(runId: string, target: SeedTarget): Promise<SeedManifest> {
  const manifest = JSON.parse(await readFile(manifestPath(runId), "utf8")) as SeedManifest;
  const saved = manifest?.originalCapacity;
  const progress = manifest?.progress;
  if (
    manifest?.runId !== runId ||
    typeof manifest.password !== "string" ||
    typeof manifest.passwordHash !== "string" ||
    typeof manifest.completed !== "boolean" ||
    typeof manifest.capacityNeedsRestoring !== "boolean" ||
    !validCheckpoint(progress?.usersWritten) ||
    !validCheckpoint(progress?.followsWritten) ||
    (progress.followsWritten > 0 && progress.usersWritten !== PERFORMANCE_FOLLOWER_COUNT) ||
    (manifest.completed && progress.followsWritten !== PERFORMANCE_FOLLOWER_COUNT) ||
    typeof saved?.tableIds?.users !== "string" ||
    typeof saved?.tableIds?.follows !== "string" ||
    !isCapacity(saved.users) ||
    !isCapacity(saved.follows) ||
    !isCapacity(saved.followerIndex)
  ) {
    throw new Error("The performance seed manifest is invalid");
  }
  for (const key of Object.keys(target) as (keyof SeedTarget)[]) {
    if (target[key] !== manifest.target?.[key]) {
      throw new Error(`The configured ${key} does not match the seed manifest`);
    }
  }
  return manifest;
}

async function restoreCapacity(manifest: SeedManifest): Promise<void> {
  if (!manifest.capacityNeedsRestoring) return;
  await applySeedCapacity(documentClient, manifest.target, manifest.originalCapacity);
  manifest.capacityNeedsRestoring = false;
  await saveManifest(manifest);
  console.log("Restored the original Users, Follows, and follower-index capacity.");
}

async function runSeed(manifest: SeedManifest, signal: AbortSignal): Promise<void> {
  const baseline = await captureSeedCapacity(documentClient, manifest.target);
  if (
    baseline.tableIds.users !== manifest.originalCapacity.tableIds.users ||
    baseline.tableIds.follows !== manifest.originalCapacity.tableIds.follows
  ) {
    throw new Error("The seed tables no longer match the manifest");
  }
  const boosted = boostedSeedCapacity(baseline);
  manifest.originalCapacity = baseline;
  manifest.capacityNeedsRestoring = true;
  await saveManifest(manifest);
  let seedError: unknown;
  try {
    signal.throwIfAborted();
    await applySeedCapacity(documentClient, manifest.target, boosted);
    await seedPerformanceRows(
      documentClient,
      manifest.runId,
      manifest.passwordHash,
      manifest.progress,
      {
        users: boosted.users.WriteCapacityUnits * 0.9,
        follows: Math.min(boosted.follows.WriteCapacityUnits, boosted.followerIndex.WriteCapacityUnits) * 0.9,
      },
      async (progress) => {
        manifest.progress = progress;
        await saveManifest(manifest);
        if (progress.usersWritten === PERFORMANCE_FOLLOWER_COUNT) {
          if (!progress.followsWritten) console.log("Wrote all 10,000 follower accounts.");
          else if (progress.followsWritten % 1000 === 0) {
            console.log(`Wrote ${progress.followsWritten} of 10,000 follow relationships.`);
          }
        }
      },
      signal,
    );
    manifest.completed = true;
  } catch (error) {
    seedError = error;
    throw error;
  } finally {
    try {
      await restoreCapacity(manifest);
    } catch (error) {
      if (seedError) throw new AggregateError([seedError, error], "Seeding and capacity restoration failed");
      throw error;
    }
  }
}

async function main(args: string[]): Promise<void> {
  if (args.length === 0 || (args.length === 1 && args[0] === "--help")) {
    console.log([
      "Create one author and 10,000 followers.",
      "  npm run seed:performance -- --seed --confirm",
      "  npm run seed:performance -- --resume RUN_ID --confirm",
      "  npm run seed:performance -- --restore RUN_ID --confirm",
    ].join("\n"));
    return;
  }

  const [command, id] = args;
  const create = command === "--seed" && args.length === 2 && id === "--confirm";
  if (!create && (
    (command !== "--resume" && command !== "--restore") ||
    args.length !== 3 || !RUN_ID_PATTERN.test(id ?? "") || args[2] !== "--confirm"
  )) {
    throw new Error("Use --seed, --resume RUN_ID, or --restore RUN_ID with --confirm");
  }

  const target = {
    region: awsRegion,
    usersTable: tableNames.users,
    followsTable: tableNames.follows,
    followerIndex: followeeIndexName,
  };
  if (target.usersTable === target.followsTable) {
    throw new Error("The seed requires separate Users and Follows tables");
  }
  await mkdir(SEED_DIRECTORY, { recursive: true });
  const lockPath = resolve(SEED_DIRECTORY, "seed.lock");
  const lock = await open(lockPath, "wx").catch((error: NodeJS.ErrnoException) => {
    if (error.code === "EEXIST") {
      throw new Error(`A performance seed already owns ${lockPath}`);
    }
    throw error;
  });
  const controller = new AbortController();
  const cancel = () => controller.abort(new Error("Seed interrupted"));
  process.once("SIGINT", cancel);
  process.once("SIGTERM", cancel);
  const runId = create ? randomBytes(8).toString("hex") : id;
  let hasManifest = false;
  try {
    await lock.close();
    console.log(`Performance seed run ${runId}`);
    let manifest: SeedManifest;
    if (create) {
      const password = `Load-${randomBytes(18).toString("hex")}!`;
      manifest = {
        runId,
        target,
        password,
        passwordHash: await new PasswordHasher().hash(password),
        progress: { usersWritten: 0, followsWritten: 0 },
        completed: false,
        originalCapacity: await captureSeedCapacity(documentClient, target),
        capacityNeedsRestoring: false,
      };
      await saveManifest(manifest);
      hasManifest = true;
    } else {
      manifest = await loadManifest(runId, target);
      hasManifest = true;
      await restoreCapacity(manifest);
      if (command === "--restore") return;
    }

    if (!manifest.completed) await runSeed(manifest, controller.signal);
    console.log(`Author: ${seedAuthorAlias(runId)}`);
    console.log(`Sample follower: ${seedFollowerAlias(runId, 1)}`);
    console.log(`Verified followers: ${PERFORMANCE_FOLLOWER_COUNT.toLocaleString("en-US")}`);
    console.log(`Private manifest and login password: ${manifestPath(runId)}`);
  } catch (error) {
    if (hasManifest) {
      console.error(`Resume with npm run seed:performance -- --resume ${runId} --confirm`);
      console.error(`To restore capacity only, run npm run seed:performance -- --restore ${runId} --confirm`);
    }
    throw error;
  } finally {
    process.off("SIGINT", cancel);
    process.off("SIGTERM", cancel);
    await unlink(lockPath);
  }
}

if (require.main === module) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
