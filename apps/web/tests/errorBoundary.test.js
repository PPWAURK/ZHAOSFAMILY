import React from "react";
import ReactTestRenderer from "react-test-renderer";
import * as Sentry from "@sentry/browser";
import RootError from "@/app/error";
import GlobalError from "@/app/global-error";

jest.mock("@sentry/browser", () => ({
  captureException: jest.fn(),
}));

jest.mock("@/shared/hooks/usePreferredLanguage", () => ({
  usePreferredLanguage: () => ["fr", jest.fn()],
}));

function render(element) {
  let renderer;
  ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(element);
  });
  return renderer;
}

describe.each([
  ["app/error", RootError],
  ["app/global-error", GlobalError],
])("%s", (boundaryName, Boundary) => {
  beforeEach(() => Sentry.captureException.mockClear());

  test("reports the error once with its digest and a boundary tag", () => {
    const error = Object.assign(new Error("render failed"), { digest: "abc123" });

    render(React.createElement(Boundary, { error, reset: jest.fn() }));

    expect(Sentry.captureException).toHaveBeenCalledTimes(1);
    expect(Sentry.captureException).toHaveBeenCalledWith(error, {
      tags: { boundary: boundaryName },
      extra: { digest: "abc123" },
    });
  });

  test("offers a retry button that calls reset", () => {
    const reset = jest.fn();
    const renderer = render(React.createElement(Boundary, { error: new Error("boom"), reset }));

    const button = renderer.root.findAll((node) => node.type === "button")[0];
    ReactTestRenderer.act(() => button.props.onClick());

    expect(reset).toHaveBeenCalledTimes(1);
  });

  test("shows the message in the preferred language and never the raw error", () => {
    const renderer = render(
      React.createElement(Boundary, {
        error: new Error("secret internal detail"),
        reset: jest.fn(),
      }),
    );

    const text = JSON.stringify(renderer.toJSON());
    expect(text).toContain("Une erreur est survenue");
    expect(text).not.toContain("secret internal detail");
  });
});
