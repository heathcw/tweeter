// AI-assisted: see AI-ATTRIBUTION.md

import type { IsFollowerRequest } from "tweeter-shared";
import { apiHandler } from "./ApiGateway";
import { toUser } from "./followHandlers";
import { followService } from "./ServiceProvider";

export const handler = apiHandler<IsFollowerRequest>(async (request) => {
  const isFollower = await followService.getIsFollowerStatus(
    request.token,
    toUser(request.user),
    toUser(request.selectedUser),
  );
  return { isFollower };
});
