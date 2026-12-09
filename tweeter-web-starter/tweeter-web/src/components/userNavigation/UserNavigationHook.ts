import { UserNavigationPresenter } from "../../presenter/UserNavigationPresenter";
import { useUserInfo, useUserInfoActions } from "../userInfo/UserHooks";
import { useMessageActions } from "../toaster/MessageHooks";
import { useNavigate } from "react-router-dom";
import { useRef } from "react";

export const useUserNavigation = () => {
  const { displayErrorMessage } = useMessageActions();
  const { displayedUser, authToken } = useUserInfo();
  const { setDisplayedUser } = useUserInfoActions();

  const navigate = useNavigate();

  const presenterRef = useRef<UserNavigationPresenter | null>(null);
  if (!presenterRef.current) {
    presenterRef.current = new UserNavigationPresenter();
  }

  const getUser = (alias: string) => presenterRef.current!.getUser(authToken!, alias);

  return {
    getUser,
    navigateToUser: async (
      event: React.MouseEvent,
      featureURL: string,
      alias: string,
    ): Promise<void> => {
      event.preventDefault();

      try {
        const toUser = await getUser(alias);

        if (toUser) {
          if (!toUser.equals(displayedUser!)) {
            setDisplayedUser(toUser);
            navigate(`${featureURL}/${toUser.alias}`);
          }
        }
      } catch (error) {
        displayErrorMessage(
          `Failed to get user because of exception: ${error}`,
        );
      }
    },
  };
};
