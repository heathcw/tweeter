// AI-assisted: see AI-ATTRIBUTION.md

import {
  PostStatusPresenter,
  PostStatusView,
} from "../../src/presenter/PostStatusPresenter";
import { StatusService } from "../../src/model.service/StatusService";
import { AuthToken, Status, User } from "tweeter-shared";
import {
  mock,
  instance,
  verify,
  anything,
  spy,
  when,
  capture,
} from "@typestrong/ts-mockito";

describe("PostStatusPresenter", () => {
  let mockPostStatusPresenterView: PostStatusView;
  let postStatusPresenter: PostStatusPresenter;
  let mockService: StatusService;
  let testUser: User;
  let testStatus: Status;

  const authToken = new AuthToken("test-token", Date.now());
  beforeEach(() => {
    mockPostStatusPresenterView = mock<PostStatusView>();
    const mockPostStatusViewInstance = instance(mockPostStatusPresenterView);
    when(
      mockPostStatusPresenterView.displayInfoMessage(anything(), 0),
    ).thenReturn("messageId123");

    const postStatusPresenterSpy = spy(
      new PostStatusPresenter(mockPostStatusViewInstance),
    );
    postStatusPresenter = instance(postStatusPresenterSpy);

    mockService = mock<StatusService>();
    when(postStatusPresenterSpy.service).thenReturn(instance(mockService));

    testUser = new User("testuser", "Test", "User", "");
    testStatus = new Status("Test post", testUser, Date.now());
  });

  it("tells the view to display a posting status message", async () => {
    await postStatusPresenter.submitPost(
      null,
      "Test post",
      testUser,
      authToken,
    );
    verify(
      mockPostStatusPresenterView.displayInfoMessage("Posting status...", 0),
    ).once();
  });

  it("calls postStatus on the post status service with the correct status string and auth token", async() => {
    await postStatusPresenter.submitPost(
      null,
      "Test post",
      testUser,
      authToken,
    );
    let [capturedAuthToken, capturedStatus] = capture(mockService.postStatus).last();
    expect(capturedAuthToken).toEqual(authToken);
    expect(capturedStatus.post).toEqual("Test post");
  });

  it("tells the view to clear the info message that was displayed previously, clears the post, and displays a status posted message when successful", async () => {
    await postStatusPresenter.submitPost(
      null,
      "Test post",
      testUser,
      authToken,
    );

    verify(mockPostStatusPresenterView.deleteMessage("messageId123")).once();
    verify(mockPostStatusPresenterView.setPost("")).once();
    verify(
      mockPostStatusPresenterView.displayInfoMessage("Successfully Posted!", 2000),
    ).once();
  });

  it("tells the view to clear the info message and display an error message but does not tell it to clear the post or display a status posted message when unsuccessful", async () => {
    let error = new Error("An error occurred");
    when(mockService.postStatus(anything(), anything())).thenThrow(error);

    await postStatusPresenter.submitPost(
      null,
      "Test post",
      testUser,
      authToken,
    );
    verify(mockPostStatusPresenterView.displayErrorMessage(
      `Failed to post the status because of exception: ${(error as Error).message}`,
    )).once();
    verify(mockPostStatusPresenterView.deleteMessage(anything())).once();
    verify(mockPostStatusPresenterView.setPost(anything())).never();
    verify(
      mockPostStatusPresenterView.displayInfoMessage("Successfully Posted!", 2000),
    ).never();
  })
});
