// AI-assisted: see AI-ATTRIBUTION.md

import { User } from "tweeter-shared";
import { FollowDaoFactory } from "../dao/DaoFactory";
import type { FollowDao } from "../dao/FollowDao";
import type { UserRecord } from "../dao/PersistenceTypes";
import { AuthorizationService } from "./AuthorizationService";
import { ClientError } from "./ClientError";
import { normalizeAlias, requireExistingUser, requirePageSize } from "./validation";

export class FollowService {
  public constructor(
    private readonly daoFactory: FollowDaoFactory,
    private readonly authorizationService: AuthorizationService,
  ) {}

  public async loadMoreFollowers(
    token: string,
    userAlias: string,
    pageSize: number,
    lastItem: User | null,
  ): Promise<[User[], boolean]> {
    return this.loadUserPage("getFollowers", token, userAlias, pageSize, lastItem);
  }

  public async loadMoreFollowees(
    token: string,
    userAlias: string,
    pageSize: number,
    lastItem: User | null,
  ): Promise<[User[], boolean]> {
    return this.loadUserPage("getFollowees", token, userAlias, pageSize, lastItem);
  }

  public async follow(
    token: string,
    user: User,
  ): Promise<[followerCount: number, followeeCount: number]> {
    return this.changeFollow(token, user, "follow");
  }

  public async unfollow(
    token: string,
    user: User,
  ): Promise<[followerCount: number, followeeCount: number]> {
    return this.changeFollow(token, user, "unfollow");
  }

  public async getFollowerCount(token: string, user: User): Promise<number> {
    return (await this.getAuthorizedUser(token, user)).followerCount;
  }

  public async getFolloweeCount(token: string, user: User): Promise<number> {
    return (await this.getAuthorizedUser(token, user)).followeeCount;
  }

  public async getIsFollowerStatus(
    token: string,
    _user: User,
    selectedUser: User,
  ): Promise<boolean> {
    // The actor comes only from the token; the request's current-user DTO is
    // retained for client compatibility but is never trusted for authorization.
    const followerAlias = await this.authorizationService.authorize(token);
    const followeeAlias = this.requireAlias(selectedUser);
    await requireExistingUser(this.daoFactory.createUserDao(), followeeAlias);
    if (followerAlias === followeeAlias) {
      return false;
    }

    return this.daoFactory
      .createFollowDao()
      .isFollower(followerAlias, followeeAlias);
  }

  private async changeFollow(token: string, user: User, action: "follow" | "unfollow"): Promise<[number, number]> {
    const followerAlias = await this.authorizationService.authorize(token);
    const followeeAlias = this.requireAlias(user);
    if (followerAlias === followeeAlias) {
      throw new ClientError(`You cannot ${action} yourself`);
    }

    const users = this.daoFactory.createUserDao();
    await requireExistingUser(users, followeeAlias);
    const follows = this.daoFactory.createFollowDao();
    if (action === "follow") {
      if (!(await follows.createFollow(followerAlias, followeeAlias))) {
        throw new ClientError("You are already following this user");
      }
    } else if (!(await follows.deleteFollow(followerAlias, followeeAlias))) {
      throw new ClientError("You are not following this user");
    }

    const followee = await requireExistingUser(users, followeeAlias);
    return [followee.followerCount, followee.followeeCount];
  }

  private async getAuthorizedUser(token: string, user: User): Promise<UserRecord> {
    await this.authorizationService.authorize(token);
    return requireExistingUser(this.daoFactory.createUserDao(), this.requireAlias(user));
  }

  private async loadUserPage(
    query: keyof Pick<FollowDao, "getFollowers" | "getFollowees">,
    token: string,
    userAlias: string,
    pageSize: number,
    lastItem: User | null,
  ): Promise<[User[], boolean]> {
    await this.authorizationService.authorize(token);
    const normalizedAlias = normalizeAlias(userAlias);
    const users = this.daoFactory.createUserDao();
    await requireExistingUser(users, normalizedAlias);
    requirePageSize(pageSize);

    const page = await this.daoFactory.createFollowDao()[query](
      normalizedAlias,
      pageSize,
      lastItem === null ? null : this.requireAlias(lastItem),
    );
    // UserDao.getUsers preserves alias order after DynamoDB BatchGet.
    const records = await users.getUsers(page.items);
    return [records.map((record) => User.fromDto(record)!), page.hasMore];
  }

  private requireAlias(user: User): string {
    if (
      user == null ||
      typeof user.alias !== "string" ||
      user.alias.trim() === ""
    ) {
      throw new ClientError("Missing user");
    }

    return normalizeAlias(user.alias);
  }
}
