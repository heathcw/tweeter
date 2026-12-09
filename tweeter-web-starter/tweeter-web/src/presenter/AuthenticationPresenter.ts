// AI-assisted: see AI-ATTRIBUTION.md

import type { AuthToken, User } from "tweeter-shared";
import { UserService } from "../model.service/UserService";
import { AuthView, Presenter } from "./Presenter";

export abstract class AuthenticationPresenter<V extends AuthView> extends Presenter<V> {
  protected readonly service = new UserService();

  protected async authenticate(
    request: () => Promise<[User, AuthToken]>,
    description: string,
    rememberMe: boolean,
    originalUrl?: string | null,
  ): Promise<void> {
    await this.doFailureReportingOperation(async () => {
      this.view.setIsLoading(true);
      const [user, authToken] = await request();
      this.view.updateUserInfo(user, user, authToken, rememberMe);
      this.view.navigate(originalUrl || `/feed/${user.alias}`);
    }, description);
    this.view.setIsLoading(false);
  }
}
