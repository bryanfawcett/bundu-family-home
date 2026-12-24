import { readdirSync, readFileSync } from "node:fs";

it("takes every icon of the apps from tv/src/icons.tsx", () => {
  const others = readdirSync("tv/src", { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file))
    .filter((file) =>
      readFileSync(`tv/src/${file}`, "utf8").includes("lucide"),
    );
  expect(others).toEqual([]);
});
