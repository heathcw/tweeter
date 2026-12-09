// AI-assisted: see AI-ATTRIBUTION.md

import { statusPageHandler } from "./statusPageHandler";
import { statusService } from "./ServiceProvider";

export const handler = statusPageHandler((...args) =>
  statusService.loadMoreStoryItems(...args),
);
