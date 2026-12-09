import { Status, Type } from "tweeter-shared";
import UserLink from "../userNavigation/UserLink";

interface Props {
  status: Status;
  featurePath: string;
}

const Post = (props: Props) => {
  return (
    <>
      {props.status.segments.map((segment, index) =>
        segment.type === Type.alias ? (
          <UserLink key={index} featurePath={props.featurePath} alias={segment.text} />
        ) : segment.type === Type.url ? (
          <a
            key={index}
            href={segment.text}
            target="_blank"
            rel="noopener noreferrer"
          >
            {segment.text}
          </a>
        ) : segment.type === Type.newline ? (
          <br key={index} />
        ) : (
          segment.text
        )
      )}
    </>
  );
};

export default Post;
