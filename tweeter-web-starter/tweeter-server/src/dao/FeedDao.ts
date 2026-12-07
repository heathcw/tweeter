// AI-assisted: see AI-ATTRIBUTION.md

import { StatusDto } from "tweeter-shared";
import { DaoPage } from "./PersistenceTypes";

export interface FeedDao {
  /**
   * Adds a persisted story status to every listed user's precomputed feed.
   * Implementations must handle database batch limits and partial retries.
   * A write rate limits the capacity used by this worker across batches.
   */
  addStatusToFeeds(
    ownerAliases: string[],
    status: StatusDto,
    writeUnitsPerSecond?: number,
  ): Promise<void>;

  /** Returns one newest-first page after the optional exact status cursor. */
  getFeed(
    ownerAlias: string,
    pageSize: number,
    lastStatus: StatusDto | null,
  ): Promise<DaoPage<StatusDto>>;
}
