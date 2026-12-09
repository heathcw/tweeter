// AI-assisted: see AI-ATTRIBUTION.md

import type { GetUserRequest } from "tweeter-shared";
import { apiHandler } from "./ApiGateway";
import { userService } from "./ServiceProvider";

export const handler = apiHandler<GetUserRequest>(async ({ token, alias }) => {
  const user = await userService.getUser(token, alias);
  return { user: user?.toDto() ?? null };
});
