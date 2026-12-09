// AI-assisted: see AI-ATTRIBUTION.md

import { AuthenticationPresenter } from "./AuthenticationPresenter";
import type { AuthView } from "./Presenter";

export class LoginPresenter extends AuthenticationPresenter<AuthView> {
  public constructor(view: AuthView) {
    super(view);
  }

  public doLogin(
    originalUrl: string | null,
    alias: string,
    password: string,
    rememberMe: boolean,
  ): Promise<void> {
    return this.authenticate(
      () => this.service.login(alias, password),
      "log user in",
      rememberMe,
      originalUrl,
    );
  }
}
