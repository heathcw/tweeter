// AI-assisted: see AI-ATTRIBUTION.md

import { PostStatusRequest, Status } from "tweeter-shared";
import { ClientError } from "../service/ClientError";
import { apiHandler } from "./ApiGateway";
import { statusService } from "./ServiceProvider";

export const handler = apiHandler<PostStatusRequest>(async (request) => {
  const status = Status.fromDto(request.status);
  if (status === null) {
    throw new ClientError("Missing status");
  }

  await statusService.postStatus(request.token, status);
});
