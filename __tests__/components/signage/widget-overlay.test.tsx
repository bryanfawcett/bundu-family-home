import { act, render } from "@testing-library/react";
import { WidgetOverlay } from "@/components/signage/widget-overlay";
import { useSignageStore } from "@/lib/stores/signage-store";
import type { ThemeId } from "@/lib/themes";

jest.mock("@/components/signage/widgets/clock-widget", () => ({
  ClockWidget: () => <i>clock</i>,
}));
jest.mock("@/components/signage/widgets/campfire-widget", () => ({
  CampfireWidget: () => <i>campfire</i>,
}));
jest.mock("@/components/signage/widgets/weather-widget", () => ({
  WeatherNow: () => null,
  WeatherWidget: ({ short }: { short: boolean }) => (
    <i>{short ? "short weather" : "weather"}</i>
  ),
}));
jest.mock("@/components/signage/widgets/news-widget", () => ({
  NewsWidget: () => <i>news</i>,
}));

/** What each of the three columns holds, left to right. */
function columns(theme: ThemeId, news: boolean, messages = true) {
  act(() => {
    const { widgetVisibility } = useSignageStore.getState();
    useSignageStore.setState({
      theme,
      widgetVisibility: { ...widgetVisibility, news, messages },
    });
  });
  const { container } = render(<WidgetOverlay />);
  return Array.from(container.firstElementChild!.children).map((column) =>
    Array.from(column.querySelectorAll("i"), (one) => one.textContent),
  );
}

it.each<ThemeId>([
  "mzizi",
  "african-christmas",
  "northern-christmas",
  "new-year",
])("puts the campfire in the middle of %s", (theme) => {
  expect(columns(theme, false)).toEqual([["clock"], ["campfire"], ["weather"]]);
});

it("lets news share the right side with a shorter forecast", () => {
  expect(columns("mzizi", true)).toEqual([
    ["clock"],
    ["campfire"],
    ["short weather", "news"],
  ]);
});

it("leaves the middle to the theme when the campfire is hidden", () => {
  expect(columns("mzizi", false, false)[1]).toEqual([]);
});
