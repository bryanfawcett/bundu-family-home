import { readdirSync, readFileSync } from "node:fs";

it("takes every icon of the apps from tv/src/icons.tsx", () => {
  const others = readdirSync("tv/src", { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file) && file !== "icons.tsx")
    .filter((file) =>
      readFileSync(`tv/src/${file}`, "utf8").includes("lucide-react-native"),
    );
  expect(others).toEqual([]);
});
