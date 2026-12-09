// AI-assisted: see AI-ATTRIBUTION.md

import { Link } from "react-router-dom";
import { useUserNavigation } from "./UserNavigationHook";

interface Props {
  alias: string;
  featurePath: string;
}

export default function UserLink({ alias, featurePath }: Props) {
  const { navigateToUser } = useUserNavigation();
  return (
    <Link
      to={`${featurePath}/${alias}`}
      onClick={(event) => navigateToUser(event, featurePath, alias)}
    >
      {alias}
    </Link>
  );
}
