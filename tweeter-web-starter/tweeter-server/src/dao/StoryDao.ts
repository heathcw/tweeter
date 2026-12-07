// AI-assisted: see AI-ATTRIBUTION.md

import { StatusDto } from "tweeter-shared";
import { DaoPage } from "./PersistenceTypes";

export type StoryKey = {
  authorAlias: string;
  timestamp: number;
};

export interface StoryDao {
  /**
   * Stores the complete status and author snapshot. A duplicate
   * author/timestamp key is rejected rather than overwriting an existing post.
   */
  putStatus(status: StatusDto): Promise<void>;

  /** Returns the requested statuses in key order. Every key must exist. */
  getStatuses(keys: StoryKey[]): Promise<StatusDto[]>;

  /** Returns one newest-first page after the optional timestamp cursor. */
  getStory(
    authorAlias: string,
    pageSize: number,
    lastTimestamp: number | null,
  ): Promise<DaoPage<StatusDto>>;
}
