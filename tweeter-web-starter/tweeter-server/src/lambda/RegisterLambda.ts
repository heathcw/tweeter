// AI-assisted: see AI-ATTRIBUTION.md

import type { RegisterRequest } from "tweeter-shared";
import { authHandler } from "./ApiGateway";
import { userService } from "./ServiceProvider";

export const handler = authHandler<RegisterRequest>((request) =>
  userService.register(
    request.firstName,
    request.lastName,
    request.alias,
    request.password,
    request.userImage,
    request.imageFileExtension,
  ),
);
