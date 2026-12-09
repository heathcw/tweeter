// AI-assisted: see AI-ATTRIBUTION.md

import {
  AuthToken,
  PostStatusRequest,
  Status,
} from "tweeter-shared";
import { ServerFacade } from "../model.network/ServerFacade";
import { createPageRequest, Service } from "./Service";

export class StatusService implements Service {
  public constructor(private readonly serverFacade = new ServerFacade()) {}

  public async loadMoreFeedItems(
    authToken: AuthToken,
    userAlias: string,
    pageSize: number,
    lastItem: Status | null,
  ): Promise<[Status[], boolean]> {
    return this.serverFacade.loadMoreFeedItems(
      createPageRequest(authToken, userAlias, pageSize, lastItem),
    );
  }

  public async loadMoreStoryItems(
    authToken: AuthToken,
    userAlias: string,
    pageSize: number,
    lastItem: Status | null,
  ): Promise<[Status[], boolean]> {
    return this.serverFacade.loadMoreStoryItems(
      createPageRequest(authToken, userAlias, pageSize, lastItem),
    );
  }

  public async postStatus(
    authToken: AuthToken,
    newStatus: Status,
  ): Promise<void> {
    const request: PostStatusRequest = {
      token: authToken.token,
      status: newStatus.toDto(),
    };
    await this.serverFacade.postStatus(request);
  }
}
