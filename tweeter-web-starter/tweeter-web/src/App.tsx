import "./App.css";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import Login from "./components/authentication/login/Login";
import Register from "./components/authentication/register/Register";
import MainLayout from "./components/mainLayout/MainLayout";
import Toaster from "./components/toaster/Toaster";
import { useUserInfo } from "./components/userInfo/UserHooks";
import { FollowerPresenter } from "./presenter/FollowerPresenter";
import { FeedPresenter } from "./presenter/FeedPresenter";
import { Status, User } from "tweeter-shared";
import type { PageItemPresenter, PageItemView } from "./presenter/PageItemPresenter";
import type { Service } from "./model.service/Service";
import ItemScroller from "./components/mainLayout/ItemScroller";
import StatusItem from "./components/statusItem/StatusItem";
import UserItem from "./components/userItem/UserItem";
import { StoryPresenter } from "./presenter/StoryPresenter";
import { FolloweePresenter } from "./presenter/FolloweePresenter";

const App = () => {
  const { currentUser, authToken } = useUserInfo();

  const isAuthenticated = (): boolean => {
    return !!currentUser && !!authToken;
  };

  return (
    <div>
      <Toaster position="top-right" />
      <BrowserRouter>
        {isAuthenticated() ? (
          <AuthenticatedRoutes />
        ) : (
          <UnauthenticatedRoutes />
        )}
      </BrowserRouter>
    </div>
  );
};

const AuthenticatedRoutes = () => {
  const { displayedUser } = useUserInfo();

  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route
          index
          element={<Navigate to={`/feed/${displayedUser!.alias}`} />}
        />
        <Route
          path="feed/:displayedUser"
          element={
            buildItemScroller("/feed", displayedUser!, (view: PageItemView<Status>) => new FeedPresenter(view), renderStatusItem)
          }
        />
        <Route
          path="story/:displayedUser"
          element={
            buildItemScroller("/story", displayedUser!, (view: PageItemView<Status>) => new StoryPresenter(view), renderStatusItem)
          }
        />
        <Route
          path="followees/:displayedUser"
          element={
            buildItemScroller("/followees", displayedUser!, (view: PageItemView<User>) => new FolloweePresenter(view), renderUserItem)
          }
        />
        <Route
          path="followers/:displayedUser"
          element={
            buildItemScroller("/followers", displayedUser!, (view: PageItemView<User>) => new FollowerPresenter(view), renderUserItem)
          }
        />
        <Route path="logout" element={<Navigate to="/login" />} />
        <Route
          path="*"
          element={<Navigate to={`/feed/${displayedUser!.alias}`} />}
        />
      </Route>
    </Routes>
  );
};

const UnauthenticatedRoutes = () => {
  const location = useLocation();

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="*" element={<Login originalUrl={location.pathname} />} />
    </Routes>
  );
};

function buildItemScroller<T>(
  featurePath: string,
  displayedUser: User,
  presenterFactory: (view: PageItemView<T>) => PageItemPresenter<T, Service>,
  itemComponentFactory: (item: T, featurePath: string) => JSX.Element,
) {
  return (
    <ItemScroller
      key={`${featurePath}-${displayedUser.alias}`}
      featurePath={featurePath}
      presenterFactory={presenterFactory}
      itemComponentFactory={itemComponentFactory}
    />
  );
}

const renderStatusItem = (status: Status, featurePath: string) => (
  <StatusItem status={status} featurePath={featurePath} />
);

const renderUserItem = (user: User, featurePath: string) => (
  <UserItem user={user} featurePath={featurePath} />
);

export default App;
