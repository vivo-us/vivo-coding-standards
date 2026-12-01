import { AppTopBar, AppTopBarLink, Page } from "@kosmeo-ui/react";
import { faFolderOpen } from "@fortawesome/free-solid-svg-icons";
import { LiveIndicator } from "./LiveIndicator";
import { NavLink, Outlet } from "react-router";
import { ThemeToggle } from "./ThemeToggle";
import { UserMenu } from "./UserMenu";
import "./AppLayout.css";

export const AppLayout = () => (
  <div className="ex-shell">
    <AppTopBar
      brand={<span className="ex-brand">Exampleo</span>}
      navLabel="Sections"
      actions={
        <>
          <LiveIndicator />
          <ThemeToggle />
          <UserMenu />
        </>
      }
    >
      <AppTopBarLink as={NavLink} to="/projects" icon={faFolderOpen}>
        Projects
      </AppTopBarLink>
    </AppTopBar>
    <main className="ex-body">
      <Page padded gap="md" maxWidth="default">
        <Outlet />
      </Page>
    </main>
  </div>
);
