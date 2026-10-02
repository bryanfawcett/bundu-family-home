import { render, screen, fireEvent } from "@testing-library/react";
import { ComponentErrorBoundary } from "@/components/ui/component-error-boundary";

// Mock the logger
jest.mock("@/lib/utils/logger", () => ({
  logger: {
    error: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
  },
}));

// Suppress console.error for error boundary tests
const originalError = console.error;
beforeAll(() => {
  console.error = jest.fn();
});
afterAll(() => {
  console.error = originalError;
});

function ThrowError({ message = "Test error" }: { message?: string }): null {
  throw new Error(message);
}

describe("ComponentErrorBoundary", () => {
  it("should render children when there is no error", () => {
    render(
      <ComponentErrorBoundary>
        <div>Working content</div>
      </ComponentErrorBoundary>,
    );

    expect(screen.getByText("Working content")).toBeInTheDocument();
  });

  it("should show inline error message when child throws", () => {
    render(
      <ComponentErrorBoundary name="TestWidget">
        <ThrowError />
      </ComponentErrorBoundary>,
    );

    expect(screen.getByText("TestWidget failed to load")).toBeInTheDocument();
  });

  it("should show generic message when no name provided", () => {
    render(
      <ComponentErrorBoundary>
        <ThrowError />
      </ComponentErrorBoundary>,
    );

    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
  });

  it("should show retry button", () => {
    render(
      <ComponentErrorBoundary>
        <ThrowError />
      </ComponentErrorBoundary>,
    );

    expect(screen.getByText("Retry")).toBeInTheDocument();
  });

  it("should reset error state on retry", () => {
    let shouldThrow = true;

    function ConditionalError() {
      if (shouldThrow) {
        throw new Error("Conditional error");
      }
      return <div>Recovered</div>;
    }

    render(
      <ComponentErrorBoundary>
        <ConditionalError />
      </ComponentErrorBoundary>,
    );

    expect(screen.getByText("Something went wrong")).toBeInTheDocument();

    // Fix the error condition before retry
    shouldThrow = false;

    fireEvent.click(screen.getByText("Retry"));

    expect(screen.getByText("Recovered")).toBeInTheDocument();
  });

  it("should render custom fallback when provided", () => {
    render(
      <ComponentErrorBoundary fallback={<div>Custom fallback</div>}>
        <ThrowError />
      </ComponentErrorBoundary>,
    );

    expect(screen.getByText("Custom fallback")).toBeInTheDocument();
  });

  it("should log errors via structured logger", () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { logger } = require("@/lib/utils/logger");

    render(
      <ComponentErrorBoundary name="LogTest">
        <ThrowError message="logged error" />
      </ComponentErrorBoundary>,
    );

    expect(logger.error).toHaveBeenCalledWith(
      "Component error in LogTest",
      expect.any(Error),
      expect.any(Object),
    );
  });
});
