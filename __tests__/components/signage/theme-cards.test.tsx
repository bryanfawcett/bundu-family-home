import { act, fireEvent, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { ThemeCards } from "@/components/signage/theme-cards";
import type { SavedTheme } from "@/lib/family-themes/theme";
import { useRemoteNavigation } from "@/lib/hooks/use-remote-navigation";

const uploaded: SavedTheme = {
  id: "one",
  version: "v1",
  theme: {
    name: "Beach day",
    colours: {
      night: "#000000",
      sky: ["#112233"],
      text: "#ffffff",
      highlight: "#ffffff",
    },
    movements: {},
    layers: [
      { picture: 0, at: [0, 0], size: [1920, 1080] },
      { picture: 1, at: [0, 0], size: [10, 10] },
      { picture: 2, at: [0, 0], size: [300, 300] },
      { picture: 3, at: [0, 0], size: [200, 200] },
      { picture: 4, at: [0, 0], size: [900, 900], copies: 40 },
    ],
  },
};
const onChange = jest.fn();

function Cards() {
  const ref = useRef<HTMLDivElement>(null);
  useRemoteNavigation(ref);
  return (
    <div ref={ref}>
      <ThemeCards
        uploaded={[uploaded]}
        value="african-christmas"
        onChange={onChange}
      />
    </div>
  );
}
const card = (name: string) => screen.getByRole("button", { name });
const press = (key: string) =>
  fireEvent.keyDown(document.activeElement!, { key });

it("has a card for every theme, and marks the one in use", () => {
  render(<Cards />);
  expect(
    screen
      .getAllByRole("button")
      .map((one) => [one.textContent, one.getAttribute("aria-pressed")]),
  ).toEqual([
    ["Mzizi", "false"],
    ["African ChristmasIn use", "true"],
    ["Northern Christmas", "false"],
    ["New Year's", "false"],
    ["Beach day", "false"],
  ]);
});

it("moves straight up and down between cards with a remote", () => {
  render(<Cards />);
  act(() => card("African Christmas").focus());
  press("ArrowDown");
  expect(card("New Year's")).toHaveFocus();
  press("ArrowDown");
  expect(card("Beach day")).toHaveFocus();
  fireEvent.click(document.activeElement!);
  expect(onChange).toHaveBeenCalledWith("family:one");
  press("ArrowUp");
  expect(card("Northern Christmas")).toHaveFocus();
  press("ArrowUp");
  expect(card("Mzizi")).toHaveFocus();
});

it("shows only an uploaded theme's three biggest single pictures", () => {
  const { container } = render(<Cards />);
  const shown = [...container.querySelectorAll<HTMLElement>("span")]
    .map((one) => one.style.backgroundImage)
    .filter((image) => image.includes("/api/themes/pictures/"));
  expect(shown.map((image) => image.match(/v1\/(\d+)/)?.[1])).toEqual([
    "0",
    "2",
    "3",
  ]);
});
