// AI-assisted: see AI-ATTRIBUTION.md

import { TargetUserRequest, User, UserDto } from "tweeter-shared";
import { ClientError } from "../service/ClientError";
import type { FollowService } from "../service/FollowService";
import { apiHandler, pagedHandler } from "./ApiGateway";

export function toUser(dto: UserDto | null | undefined): User {
  const user = User.fromDto(dto);
  if (user === null) {
    throw new ClientError("Missing user");
  }
  return user;
}

export function countHandler(getCount: FollowService["getFollowerCount"]) {
  return apiHandler<TargetUserRequest>(async (request) => {
    const count = await getCount(request.token, toUser(request.user));
    return { count };
  });
}

export function followActionHandler(action: FollowService["follow"]) {
  return apiHandler<TargetUserRequest>(async (request) => {
    const [followerCount, followeeCount] = await action(
      request.token,
      toUser(request.user),
    );
    return { followerCount, followeeCount };
  });
}

export function userPageHandler(load: FollowService["loadMoreFollowers"]) {
  return pagedHandler<UserDto, User>(load, toUser);
}
