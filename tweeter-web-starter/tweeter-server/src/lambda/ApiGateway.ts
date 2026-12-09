// AI-assisted: see AI-ATTRIBUTION.md

import { APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda";
import type { AuthToken, PagedItemRequest, TweeterResponse, User } from "tweeter-shared";
import { ClientError } from "../service/ClientError";
import { UnauthorizedError } from "../service/UnauthorizedError";

// Returned on 200, 400, 401, and 500. API Gateway does not add this header
// to a Lambda proxy response.
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
  "Content-Type": "application/json",
};

export function parseBody<T>(event: APIGatewayProxyEvent): T {
  if (!event.body) {
    throw new ClientError("Request body is missing");
  }

  const raw = event.isBase64Encoded
    ? Buffer.from(event.body, "base64").toString("utf8")
    : event.body;

  const parsed: unknown = JSON.parse(raw);
  if (
    parsed === null ||
    typeof parsed !== "object" ||
    Array.isArray(parsed)
  ) {
    throw new ClientError("Request body must be a JSON object");
  }

  return parsed as T;
}

export function success<T extends TweeterResponse>(
  body: T,
): APIGatewayProxyResult {
  return {
    statusCode: 200,
    headers,
    body: JSON.stringify(body),
  };
}

export function failure(error: unknown): APIGatewayProxyResult {
  let statusCode = 500;
  let message = "Internal server error";
  if (error instanceof UnauthorizedError) {
    statusCode = 401;
    message = error.message;
  } else if (error instanceof ClientError || error instanceof SyntaxError) {
    statusCode = 400;
    message =
      error instanceof SyntaxError
        ? "Request body is not valid JSON"
        : error.message;
  } else {
    // Keep implementation details out of the API response while retaining
    // enough context in CloudWatch to diagnose unexpected server failures.
    console.error("Unhandled API request error", error);
  }

  return {
    statusCode,
    headers,
    body: JSON.stringify({ errorMessage: message }),
  };
}

export function apiHandler<Request>(
  handle: (request: Request) => Promise<object | void>,
): (event: APIGatewayProxyEvent) => Promise<APIGatewayProxyResult> {
  return async (event) => {
    try {
      const payload = await handle(parseBody<Request>(event));
      return success({ success: true, message: null, ...payload });
    } catch (error) {
      return failure(error);
    }
  };
}

export function pagedHandler<Dto, Item extends { toDto(): Dto }>(
  load: (
    token: string,
    userAlias: string,
    pageSize: number,
    lastItem: Item | null,
  ) => Promise<[Item[], boolean]>,
  fromDto: (dto: Dto) => Item,
) {
  return apiHandler<PagedItemRequest<Dto>>(async (request) => {
    const [items, hasMore] = await load(
      request.token,
      request.userAlias,
      request.pageSize,
      request.lastItem == null ? null : fromDto(request.lastItem),
    );
    return { items: items.map((item) => item.toDto()), hasMore };
  });
}

export function authHandler<Request>(
  authenticate: (request: Request) => Promise<[User, AuthToken]>,
) {
  return apiHandler<Request>(async (request) => {
    const [user, token] = await authenticate(request);
    return { user: user.toDto(), token: token.toDto() };
  });
}
