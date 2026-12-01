// @module-tag unit
// @module-tag platform
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ErrorNotice } from "./ErrorNotice";

describe("ErrorNotice", () => {
  it("lists the issues no field shows", () => {
    render(
      <ErrorNotice
        fieldPaths={["name"]}
        error={{
          status: 400,
          code: "invalid_request",
          message: "Invalid request body",
          issues: [
            { path: "name", message: "Too small" },
            { path: "", message: "Unrecognized key: color" },
          ],
          requestId: "req-1",
        }}
      />
    );
    expect(screen.getByText("Unrecognized key: color")).toBeInTheDocument();
    expect(screen.queryByText(/Too small/)).toBeNull();
    // A person can act on a 400 from its message alone.
    expect(screen.queryByText("req-1")).toBeNull();
  });

  it("gives the request id of an unexpected error", () => {
    render(
      <ErrorNotice
        error={{
          status: 500,
          code: "server_error",
          message: "Something went wrong",
          issues: [],
          requestId: "req-2",
        }}
      />
    );
    expect(screen.getByText("req-2")).toBeInTheDocument();
  });

  it("renders nothing without an error", () => {
    const { container } = render(<ErrorNotice error={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
