// AI-assisted: see AI-ATTRIBUTION.md

import type { Status } from "tweeter-shared";
import UserItem from "../userItem/UserItem";
import Post from "./Post";

interface Props {
  status: Status;
  featurePath: string;
}

export default function StatusItem({ status, featurePath }: Props) {
  return (
    <UserItem user={status.user} featurePath={featurePath}>
      {status.formattedDate}
      <br />
      <Post status={status} featurePath={featurePath} />
    </UserItem>
  );
}
