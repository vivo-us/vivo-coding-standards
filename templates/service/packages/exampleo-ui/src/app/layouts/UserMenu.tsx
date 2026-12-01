import { faRightFromBracket, faUser } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Button, Dropdown } from "@kosmeo-ui/react";
import { useAuth } from "@tereo-io/react";
import { useMe } from "@/lib/auth";
import "./AppLayout.css";

export const UserMenu = () => {
  const me = useMe();
  const { signOut } = useAuth();
  return (
    <Dropdown
      icon={faUser}
      size="sm"
      align="right"
      aria-label="Account"
      label={
        <span className="ex-user-label">
          {me.name ?? me.email ?? "Account"}
        </span>
      }
    >
      <div className="ex-user-menu">
        {me.email && <div className="ex-user-email">{me.email}</div>}
        <Button variant="link" size="sm" onClick={() => void signOut()}>
          <FontAwesomeIcon icon={faRightFromBracket} /> Sign out
        </Button>
      </div>
    </Dropdown>
  );
};
