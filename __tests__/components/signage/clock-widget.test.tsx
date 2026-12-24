import { render, screen } from "@testing-library/react";
import { ClockWidget } from "@/components/signage/widgets/clock-widget";

jest.mock("@/lib/stores/signage-store", () => ({
  useSignageStore: (
    selector: (s: { theme: string; clockFormat: string }) => unknown,
  ) => selector({ theme: "mzizi", clockFormat: "12h" }),
}));

describe("ClockWidget", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 9, 9, 22, 38, 0));
  });
  afterEach(() => jest.useRealTimers());

  it("renders two-digit hours", () => {
    render(<ClockWidget />);
    expect(screen.getByTestId("clock-time")).toHaveTextContent("10:38");
    expect(screen.getByText("PM")).toBeInTheDocument();
  });

  it("sizes the time to its column, not a fixed 10rem", () => {
    const { container } = render(<ClockWidget />);
    expect(container.firstElementChild).toHaveClass("@container");
    const time = screen.getByTestId("clock-time");
    expect(time.className).toMatch(/cqi/);
    expect(time).not.toHaveClass("text-[10rem]");
  });
});
