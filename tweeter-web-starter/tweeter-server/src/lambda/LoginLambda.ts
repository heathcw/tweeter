// AI-assisted: see AI-ATTRIBUTION.md

import type { LoginRequest } from "tweeter-shared";
import { authHandler } from "./ApiGateway";
import { userService } from "./ServiceProvider";

export const handler = authHandler<LoginRequest>(({ alias, password }) =>
  userService.login(alias, password),
);
