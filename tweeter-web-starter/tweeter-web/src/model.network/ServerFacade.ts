// AI-assisted: see AI-ATTRIBUTION.md

import {
  AuthResponse,
  AuthToken,
  GetUserRequest,
  GetUserResponse,
  LoginRequest,
  LogoutRequest,
  CountResponse,
  FollowActionResponse,
  IsFollowerRequest,
  IsFollowerResponse,
  PagedItemRequest,
  PagedItemResponse,
  PostStatusRequest,
  RegisterRequest,
  Status,
  StatusDto,
  TargetUserRequest,
  TweeterRequest,
  TweeterResponse,
  User,
  UserDto,
} from "tweeter-shared";
import { ClientCommunicator } from "./ClientCommunicator";

export class ServerFacade {
  private readonly clientCommunicator: ClientCommunicator;

  // The default is the ApiUrl from the Tweeter stack.
  public constructor(
    serverUrl = "https://iodbhsw2hl.execute-api.us-east-2.amazonaws.com/dev",
  ) {
    this.clientCommunicator = new ClientCommunicator(serverUrl.replace(/\/+$/, ""));
  }

  public async register(
    request: RegisterRequest,
  ): Promise<[User, AuthToken]> {
    const failureMessage = "Invalid registration";
    const response = await this.post<RegisterRequest, AuthResponse>(
      request, "/auth/register", failureMessage,
    );
    return this.toUserAndToken(response, failureMessage);
  }

  public async login(request: LoginRequest): Promise<[User, AuthToken]> {
    const failureMessage = "Invalid alias or password";
    const response = await this.post<LoginRequest, AuthResponse>(
      request, "/auth/login", failureMessage,
    );
    return this.toUserAndToken(response, failureMessage);
  }

  public async logout(request: LogoutRequest): Promise<void> {
    await this.post<LogoutRequest, TweeterResponse>(request, "/auth/logout", "Logout failed");
  }

  public async getUser(request: GetUserRequest): Promise<User | null> {
    const response = await this.post<GetUserRequest, GetUserResponse>(
      request, "/user/get", "Unable to get user",
    );
    return User.fromDto(response.user);
  }

  public async postStatus(request: PostStatusRequest): Promise<void> {
    await this.post<PostStatusRequest, TweeterResponse>(request, "/status/post", "Post status failed");
  }

  public async loadMoreStoryItems(
    request: PagedItemRequest<StatusDto>,
  ): Promise<[Status[], boolean]> {
    return this.loadPage(request, "/status/story", Status.fromDto, "status", "statuses");
  }

  public async loadMoreFeedItems(
    request: PagedItemRequest<StatusDto>,
  ): Promise<[Status[], boolean]> {
    return this.loadPage(request, "/status/feed", Status.fromDto, "status", "statuses");
  }

  public async follow(
    request: TargetUserRequest,
  ): Promise<[followerCount: number, followeeCount: number]> {
    return this.followAction(request, "/follow");
  }

  public async unfollow(
    request: TargetUserRequest,
  ): Promise<[followerCount: number, followeeCount: number]> {
    return this.followAction(request, "/unfollow");
  }

  public async getFollowerCount(request: TargetUserRequest): Promise<number> {
    return this.count(request, "/follower/count");
  }

  public async getFolloweeCount(request: TargetUserRequest): Promise<number> {
    return this.count(request, "/followee/count");
  }

  public async getIsFollowerStatus(
    request: IsFollowerRequest,
  ): Promise<boolean> {
    const response = await this.post<IsFollowerRequest, IsFollowerResponse>(
      request, "/follow/isFollower", "Unable to determine follower status",
    );
    return response.isFollower;
  }

  public async loadMoreFollowers(
    request: PagedItemRequest<UserDto>,
  ): Promise<[User[], boolean]> {
    return this.loadPage(request, "/follower/list", User.fromDto, "user", "users");
  }

  public async loadMoreFollowees(
    request: PagedItemRequest<UserDto>,
  ): Promise<[User[], boolean]> {
    return this.loadPage(request, "/followee/list", User.fromDto, "user", "users");
  }

  private async followAction(
    request: TargetUserRequest,
    endpoint: string,
  ): Promise<[number, number]> {
    const response = await this.post<TargetUserRequest, FollowActionResponse>(request, endpoint, "Follow action failed");
    return [response.followerCount, response.followeeCount];
  }

  private async count(
    request: TargetUserRequest,
    endpoint: string,
  ): Promise<number> {
    const response = await this.post<TargetUserRequest, CountResponse>(request, endpoint, "Unable to get count");
    return response.count;
  }

  private async loadPage<Dto, Item>(
    request: PagedItemRequest<Dto>,
    endpoint: string,
    fromDto: (dto: Dto) => Item | null,
    itemName: string,
    pluralName: string,
  ): Promise<[Item[], boolean]> {
    const response = await this.post<PagedItemRequest<Dto>, PagedItemResponse<Dto>>(
      request, endpoint, `Unable to load ${pluralName}`,
    );
    if (response.items == null) {
      throw new Error(`No ${pluralName} found`);
    }
    const items = response.items.map((dto) => {
      const item = fromDto(dto);
      if (item === null) {
        throw new Error(`Invalid ${itemName}`);
      }
      return item;
    });
    return [items, response.hasMore];
  }

  private async post<Request extends TweeterRequest, Response extends TweeterResponse>(
    request: Request,
    endpoint: string,
    failureMessage: string,
  ): Promise<Response> {
    const response = await this.clientCommunicator.doPost<Request, Response>(request, endpoint);
    if (!response.success) {
      console.error(response);
      throw new Error(response.message ?? failureMessage);
    }
    return response;
  }

  private toUserAndToken(
    response: AuthResponse,
    failureMessage: string,
  ): [User, AuthToken] {
    const user = User.fromDto(response.user);
    const token = AuthToken.fromDto(response.token);
    if (user === null || token === null) {
      throw new Error(failureMessage);
    }
    return [user, token];
  }
}
