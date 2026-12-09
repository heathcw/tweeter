// AI-assisted: see AI-ATTRIBUTION.md

import { Status, User } from "tweeter-shared";
import { FeedDaoFactory } from "../dao/DaoFactory";
import { AuthorizationService } from "./AuthorizationService";
import { ClientError } from "./ClientError";
import { normalizeAlias, requireExistingUser, requirePageSize, requireText } from "./validation";

const MAX_STATUS_LENGTH = 280;

export class StatusService {
  public constructor(
    private readonly daoFactory: FeedDaoFactory,
    private readonly authorizationService: AuthorizationService,
  ) {}

  public async loadMoreFeedItems(
    token: string,
    userAlias: string,
    pageSize: number,
    lastItem: Status | null,
  ): Promise<[Status[], boolean]> {
    const actorAlias = await this.authorizationService.authorize(token);
    const normalizedAlias = normalizeAlias(userAlias);
    if (actorAlias !== normalizedAlias) {
      throw new ClientError("You can only view your own feed");
    }
    await requireExistingUser(this.daoFactory.createUserDao(), normalizedAlias);
    requirePageSize(pageSize);
    if (lastItem !== null) {
      this.requireValidStatus(lastItem);
    }

    const page = await this.daoFactory.createFeedDao().getFeed(
      normalizedAlias,
      pageSize,
      lastItem?.toDto() ?? null,
    );
    return [page.items.map((dto) => this.toStatus(dto, "feed")), page.hasMore];
  }

  public async loadMoreStoryItems(
    token: string,
    userAlias: string,
    pageSize: number,
    lastItem: Status | null,
  ): Promise<[Status[], boolean]> {
    await this.authorizationService.authorize(token);
    const normalizedAlias = normalizeAlias(userAlias);
    await requireExistingUser(this.daoFactory.createUserDao(), normalizedAlias);
    requirePageSize(pageSize);

    if (
      lastItem !== null &&
      normalizeAlias(lastItem.user.alias) !== normalizedAlias
    ) {
      throw new ClientError(
        "Last status does not belong to the requested user",
      );
    }

    const page = await this.daoFactory.createStoryDao().getStory(
      normalizedAlias,
      pageSize,
      lastItem?.timestamp ?? null,
    );
    return [
      page.items.map((dto) => this.toStatus(dto, "story")),
      page.hasMore,
    ];
  }

  public async postStatus(token: string, newStatus: Status): Promise<void> {
    const actorAlias = await this.authorizationService.authorize(token);
    this.requireValidStatus(newStatus);

    const actor = await requireExistingUser(this.daoFactory.createUserDao(), actorAlias);
    const persistedStatus = new Status(
      newStatus.post,
      User.fromDto(actor)!,
      newStatus.timestamp,
    );

    try {
      await this.daoFactory
        .createStoryDao()
        .putStatus(persistedStatus.toDto());
    } catch (error) {
      if (
        error instanceof Error &&
        error.name === "ConditionalCheckFailedException"
      ) {
        throw new ClientError(
          "A status with this timestamp already exists",
        );
      }
      throw error;
    }
  }

  private requireValidStatus(status: Status): void {
    if (status == null) {
      throw new ClientError("Missing status");
    }
    requireText(status.post, "post");
    if (status.post.length > MAX_STATUS_LENGTH) {
      throw new ClientError(
        `Status cannot exceed ${MAX_STATUS_LENGTH} characters`,
      );
    }
    if (
      !Number.isSafeInteger(status.timestamp) ||
      status.timestamp < 0
    ) {
      throw new ClientError("Invalid status timestamp");
    }
    normalizeAlias(status.user.alias);
  }

  private toStatus(
    dto: ReturnType<Status["toDto"]>,
    source: "feed" | "story",
  ): Status {
    const status = Status.fromDto(dto);
    if (status === null) {
      throw new Error(`Stored ${source} contains an invalid status`);
    }
    return status;
  }
}
