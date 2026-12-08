/** @jest-environment node */
/// <reference types="node" />
// AI-assisted: see AI-ATTRIBUTION.md

import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { anything, capture, instance, mock, spy, verify, when } from "@typestrong/ts-mockito";
import type { AuthToken, Status, StatusDto } from "tweeter-shared";
import { ServerFacade } from "../../src/model.network/ServerFacade";
import { StatusService } from "../../src/model.service/StatusService";
import { PostStatusPresenter } from "../../src/presenter/PostStatusPresenter";
import type { PostStatusView } from "../../src/presenter/PostStatusPresenter";

const describeIntegration =
  process.env.RUN_POST_STATUS_INTEGRATION === "YES" ? describe : describe.skip;
const FEED_TIMEOUT_MS = 120_000;
const TEST_TIMEOUT_MS = 150_000;

function configuration(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Set ${name} to run the deployed post-status test`);
  }
  return value;
}

async function waitForFeedStatus(
  service: StatusService,
  token: AuthToken,
  followerAlias: string,
  expected: StatusDto,
): Promise<Status> {
  const deadline = performance.now() + FEED_TIMEOUT_MS;
  while (true) {
    const [page] = await service.loadMoreFeedItems(token, followerAlias, 10, null);
    const delivered = page.find(
      (status) => status.user.alias === expected.user.alias && status.timestamp === expected.timestamp,
    );
    if (delivered) return delivered;

    const remaining = deadline - performance.now();
    if (remaining <= 0) {
      throw new Error(`The status did not reach ${followerAlias}'s feed within two minutes`);
    }
    await delay(Math.min(2_000, remaining));
  }
}

describeIntegration("Posting a status through the deployed Tweeter API", () => {
  it("shows the success toast, saves the story entry, and delivers it to a follower", async () => {
    const facade = new ServerFacade(configuration("TWEETER_API_URL"));
    const authorLogin = {
      alias: configuration("TWEETER_TEST_AUTHOR_ALIAS"),
      password: configuration("TWEETER_TEST_AUTHOR_PASSWORD"),
    };
    const followerLogin = {
      alias: configuration("TWEETER_TEST_FOLLOWER_ALIAS"),
      password: configuration("TWEETER_TEST_FOLLOWER_PASSWORD"),
    };
    const sessions: AuthToken[] = [];
    try {
      const [author, authorToken] = await facade.login(authorLogin);
      sessions.push(authorToken);
      const [follower, followerToken] = await facade.login(followerLogin);
      sessions.push(followerToken);
      expect(follower.alias).not.toBe(author.alias);
      const followsAuthor = await facade.getIsFollowerStatus({
        token: followerToken.token,
        user: follower.toDto(),
        selectedUser: author.toDto(),
      });
      if (!followsAuthor) {
        throw new Error("The configured test follower must follow the test author");
      }

      const facadeSpy = spy(facade);
      const service = new StatusService(facade);
      const view = mock<PostStatusView>();
      when(view.displayInfoMessage("Posting status...", 0)).thenReturn("posting-toast");
      const presenter = new PostStatusPresenter(instance(view), service);
      const post = `Milestone 4B integration ${randomUUID()}`;

      const startedAt = Date.now();
      await presenter.submitPost(null, post, author, authorToken);

      verify(view.displayInfoMessage("Successfully Posted!", 2000)).once();
      verify(view.displayErrorMessage(anything())).never();
      verify(facadeSpy.postStatus(anything())).once();
      const [request] = capture(facadeSpy.postStatus).last();
      const timestamp = request.status.timestamp;
      expect(timestamp).toBeGreaterThanOrEqual(startedAt);
      expect(timestamp).toBeLessThanOrEqual(Date.now());
      const expected = { post, timestamp, user: author.toDto() };

      const [[latestStatus]] = await service.loadMoreStoryItems(authorToken, author.alias, 1, null);
      expect(latestStatus?.toDto()).toEqual(expected);

      const delivered = await waitForFeedStatus(service, followerToken, follower.alias, expected);
      expect(delivered.toDto()).toEqual(expected);
    } finally {
      await Promise.allSettled(sessions.map(({ token }) => facade.logout({ token })));
    }
  }, TEST_TIMEOUT_MS);
});
