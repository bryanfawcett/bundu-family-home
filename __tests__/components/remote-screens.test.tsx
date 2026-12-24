import { fireEvent, render, screen } from "@testing-library/react";
import AppError from "@/app/error";
import NotFound from "@/app/not-found";
import SignageError from "@/app/signage/error";
import PrivacyPolicyPage from "@/app/privacy/page";

type TvWindow = { ReactNativeWebView?: { postMessage: jest.Mock } };

const press = (key: string) =>
  fireEvent.keyDown(document.activeElement ?? document.body, { key });

beforeEach(() => {
  delete (window as TvWindow).ReactNativeWebView;
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe("screens for when something went wrong", () => {
  it("starts on the first action and reaches the others", () => {
    const reset = jest.fn();
    render(<AppError error={new Error("secret")} reset={reset} />);
    expect(screen.getByRole("button", { name: "Try again" })).toHaveFocus();
    press("ArrowRight");
    expect(screen.getByRole("link", { name: /display/ })).toHaveFocus();
    press("ArrowLeft");
    fireEvent.click(document.activeElement!);
    expect(reset).toHaveBeenCalled();
    expect(screen.queryByText(/secret/)).toBeNull();
  });

  it("leads from a missing page to the display", () => {
    render(<NotFound />);
    const link = screen.getByRole("link");
    expect(link).toHaveFocus();
    expect(link).toHaveAttribute("href", "/signage");
  });

  it("recovers the display with nobody there", () => {
    jest.useFakeTimers();
    const reset = jest.fn();
    render(<SignageError error={new Error("x")} reset={reset} />);
    expect(screen.getByRole("button")).toHaveFocus();
    jest.advanceTimersByTime(30_000);
    expect(reset).toHaveBeenCalledTimes(1);
  });
});

describe("the privacy policy", () => {
  it("scrolls with the arrows and asks the TV app to send Back here", () => {
    const postMessage = jest.fn();
    (window as TvWindow).ReactNativeWebView = { postMessage };
    const scrollBy = jest.fn();
    window.scrollBy = scrollBy;
    render(<PrivacyPolicyPage />);
    expect(screen.getByRole("button", { name: /go back/ })).toHaveFocus();
    press("ArrowDown");
    expect(scrollBy.mock.calls[0][0].top).toBeGreaterThan(0);
    press("ArrowUp");
    expect(scrollBy.mock.calls[1][0].top).toBeLessThan(0);
    expect(JSON.parse(postMessage.mock.calls[0][0])).toEqual({
      type: "settings",
      open: true,
    });
  });

  it("leaves a browser to its own Back button", () => {
    render(<PrivacyPolicyPage />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
