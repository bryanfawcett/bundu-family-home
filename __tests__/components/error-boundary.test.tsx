import { render, screen } from "@testing-library/react";
import { ErrorBoundary } from "@/components/error-boundary";
import "@testing-library/jest-dom";

// Component that throws an error
function ThrowError(): null {
  throw new Error("Test error");
  return null;
}

// Suppress console.error for this test
const originalError = console.error;
beforeAll(() => {
  console.error = jest.fn();
});

afterAll(() => {
  console.error = originalError;
});

describe("ErrorBoundary", () => {
  it("should render children when there is no error", () => {
    render(
      <ErrorBoundary>
        <div>Test content</div>
      </ErrorBoundary>,
    );

    expect(screen.getByText("Test content")).toBeInTheDocument();
  });

  it("should render error UI when there is an error", () => {
    render(
      <ErrorBoundary>
        <ThrowError />
      </ErrorBoundary>,
    );

    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    // What broke is for the log, not for a family in front of a TV.
    expect(screen.queryByText("Test error")).toBeNull();
  });

  it("puts the remote on the reload button", () => {
    render(
      <ErrorBoundary>
        <ThrowError />
      </ErrorBoundary>,
    );

    expect(screen.getByRole("button", { name: "Reload" })).toHaveFocus();
  });
});
