// AI-assisted: see AI-ATTRIBUTION.md

import type { ReactNode } from "react";
import type { User } from "tweeter-shared";
import UserLink from "../userNavigation/UserLink";

interface Props {
  user: User;
  featurePath: string;
  children?: ReactNode;
}

export default function UserItem({ user, featurePath, children }: Props) {
  return (
    <div className="col bg-light mx-0 px-0">
      <div className="container px-0">
        <div className="row mx-0 px-0">
          <div className="col-auto p-3">
            <img src={user.imageUrl} className="img-fluid" width="80" alt="Posting user" />
          </div>
          <div className="col">
            <h2>
              <b>{user.name}</b>{" - "}
              <UserLink featurePath={featurePath} alias={user.alias} />
            </h2>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
