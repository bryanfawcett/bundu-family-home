import { gridColumns, pictureSize } from "@/lib/calls/protocol";

describe("the picture grid", () => {
  it.each([
    [1, 1],
    [2, 2],
    [4, 2],
    [6, 3],
    [9, 3],
    [12, 4],
  ])("shows %i people in %i columns on a TV", (people, columns) => {
    expect(gridColumns(people, 1920, 940)).toBe(columns);
  });

  it("stacks people on an upright phone", () => {
    expect(gridColumns(3, 366, 716)).toBe(1);
  });
});

it("asks for smaller pictures as the call fills up, sooner on a phone", () => {
  expect(pictureSize(6, "screen")).toBe("large");
  expect(pictureSize(7, "screen")).toBe("small");
  expect(pictureSize(3, "person")).toBe("large");
  expect(pictureSize(4, "person")).toBe("small");
});
