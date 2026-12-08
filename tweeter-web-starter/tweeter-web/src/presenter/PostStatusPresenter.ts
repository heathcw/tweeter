// AI-assisted: see AI-ATTRIBUTION.md

import { AuthToken, Status } from "tweeter-shared";
import { StatusService } from "../model.service/StatusService";
import { MessageView, Presenter } from "./Presenter";

export interface PostStatusView extends MessageView {
  setIsLoading: (isLoading: boolean) => void;
  setPost: (post: string) => void;
}

export class PostStatusPresenter extends Presenter<PostStatusView> {
  public constructor(
    view: PostStatusView,
    private readonly _service: StatusService = new StatusService(),
  ) {
    super(view);
  }

  public get service(): StatusService {
    return this._service;
  }

  public async submitPost(
    event: React.MouseEvent | null,
    post: string,
    currentUser: any,
    authToken: AuthToken,
  ) {
    if (event) {
      event.preventDefault();
    }

    var postingStatusToastId = "";

    await this.doFailureReportingOperation(async () => {
      this.view.setIsLoading(true);
      postingStatusToastId = this.view.displayInfoMessage(
        "Posting status...",
        0,
      );

      const status = new Status(post, currentUser!, Date.now());

      await this.service.postStatus(authToken!, status);

      this.view.setPost("");
      this.view.displayInfoMessage("Successfully Posted!", 2000);
    }, "post the status");
    this.view.deleteMessage(postingStatusToastId);
    this.view.setIsLoading(false);
  }
}
