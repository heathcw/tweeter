// AI-assisted: see AI-ATTRIBUTION.md

import type { AuthToken, PagedItemRequest } from "tweeter-shared";

export interface Service {}

export function createPageRequest<Dto>(
  authToken: AuthToken,
  userAlias: string,
  pageSize: number,
  lastItem: { toDto(): Dto } | null,
): PagedItemRequest<Dto> {
  return { token: authToken.token, userAlias, pageSize, lastItem: lastItem?.toDto() ?? null };
}
