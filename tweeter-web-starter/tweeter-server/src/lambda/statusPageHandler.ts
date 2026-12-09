// AI-assisted: see AI-ATTRIBUTION.md

import { Status, StatusDto } from "tweeter-shared";
import { ClientError } from "../service/ClientError";
import type { StatusService } from "../service/StatusService";
import { pagedHandler } from "./ApiGateway";

export function statusPageHandler(load: StatusService["loadMoreStoryItems"]) {
  return pagedHandler<StatusDto, Status>(load, (dto) => {
    const status = Status.fromDto(dto);
    if (status === null) {
      throw new ClientError("Invalid last status");
    }
    return status;
  });
}
