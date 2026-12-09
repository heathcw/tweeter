// AI-assisted: see AI-ATTRIBUTION.md

import { useState } from "react";
import type { KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import type { AuthView } from "../../presenter/Presenter";
import { useMessageActions } from "../toaster/MessageHooks";
import { useUserInfoActions } from "../userInfo/UserHooks";

export function useAuthenticationForm() {
  const [alias, setAlias] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const navigate = useNavigate();
  const { updateUserInfo } = useUserInfoActions();
  const { displayErrorMessage } = useMessageActions();
  const listener: AuthView = { setIsLoading, displayErrorMessage, updateUserInfo, navigate };
  return {
    alias, setAlias, password, setPassword, rememberMe, setRememberMe, isLoading, listener,
  };
}

export function submitOnEnter(isDisabled: () => boolean, submit: () => void) {
  return (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Enter" && !isDisabled()) {
      submit();
    }
  };
}
