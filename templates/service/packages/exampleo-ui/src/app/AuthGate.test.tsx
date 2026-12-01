// @module-tag unit
// @module-tag platform
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { signInAs } from "@/testing/tereo";
import { AuthGate } from "./AuthGate";

describe("AuthGate", () => {
  it("shows the app to someone holding an Exampleo permission", () => {
    signInAs(["exampleo.projects.read"]);
    render(<AuthGate>The app</AuthGate>);
    expect(screen.getByText("The app")).toBeInTheDocument();
  });

  it("says there is no access to someone holding none", () => {
    signInAs([]);
    render(<AuthGate>The app</AuthGate>);
    expect(screen.getByRole("heading", { name: "No access" })).toBeVisible();
    expect(screen.queryByText("The app")).toBeNull();
  });
});
