// AI-assisted: see AI-ATTRIBUTION.md

import type { LogoutRequest } from "tweeter-shared";
import { apiHandler } from "./ApiGateway";
import { userService } from "./ServiceProvider";

export const handler = apiHandler<LogoutRequest>(({ token }) =>
  userService.logout(token),
);
