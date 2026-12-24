/**
 * @jest-environment node
 */
import { NextRequest } from "next/server";
import { GET } from "@/app/api/signage/towns/route";

const from = (geo?: { country: string }) =>
  GET(
    Object.assign(
      new NextRequest("https://home.bundu.family/api/signage/towns"),
      { geo },
    ),
  );

it("lists the towns of the country that the device is in, in order", async () => {
  const res = from({ country: "ZW" });
  const names = (await res.json()).map((town: { name: string }) => town.name);
  expect(names).toContain("Bulawayo");
  expect(names).toEqual(
    [...names].sort((a: string, b: string) => a.localeCompare(b)),
  );
  expect(res.headers.get("cache-control")).toContain("no-store");
});

it.each([undefined, { country: "T1" }, { country: "constructor" }])(
  "offers nothing when the country is not known (%o)",
  async (geo) => {
    expect(await from(geo).json()).toEqual([]);
  },
);
