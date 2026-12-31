/** @jest-environment node */

jest.mock("react-native", () => ({ Platform: { OS: "ios" } }), {
  virtual: true,
});
jest.mock(
  "expo-background-task",
  () => ({
    BackgroundTaskResult: { Success: 1 },
  }),
  { virtual: true },
);
jest.mock("expo-task-manager", () => ({ defineTask: jest.fn() }), {
  virtual: true,
});
jest.mock(
  "expo-sqlite/kv-store",
  () => {
    const values = new Map<string, string>();
    return {
      __esModule: true,
      values,
      default: {
        getItemSync: (key: string) => values.get(key) ?? null,
        setItemSync: (key: string, value: string) => values.set(key, value),
        removeItemSync: (key: string) => values.delete(key),
      },
    };
  },
  { virtual: true },
);
jest.mock("@/tv/src/seal", () => ({ forgetSealed: jest.fn(async () => {}) }));
jest.mock("@/tv/src/apple/api", () => ({
  SignedOutError: class SignedOutError extends Error {},
  fetchWeather: jest.fn(),
}));
jest.mock("@/tv/src/mobile/api", () => ({
  fetchRoom: jest.fn(),
  fetchOnCall: jest.fn(),
}));
jest.mock("@/tv/src/mobile/widgets/layouts", () => ({
  widgets: Object.fromEntries(
    ["family", "weather", "countdown"].map((name) => [
      name,
      {
        updateTimeline: jest.fn(),
        updateSnapshot: jest.fn(),
      },
    ]),
  ),
}));

// Load native code at runtime: its own tsconfig checks the React Native types.
jest.requireActual("@/tv/src/mobile/widgets/use-widgets");
const { SignedOutError } = jest.requireMock("@/tv/src/apple/api") as {
  SignedOutError: new () => Error;
};
const { fetchRoom, fetchOnCall } = jest.requireMock("@/tv/src/mobile/api") as {
  fetchRoom: jest.Mock;
  fetchOnCall: jest.Mock;
};

const { values } = jest.requireMock("expo-sqlite/kv-store") as {
  values: Map<string, string>;
};
const { defineTask } = jest.requireMock("expo-task-manager") as {
  defineTask: jest.Mock;
};
const { widgets } = jest.requireMock("@/tv/src/mobile/widgets/layouts") as {
  widgets: Record<
    string,
    { updateTimeline: jest.Mock; updateSnapshot: jest.Mock }
  >;
};
const { Platform } = jest.requireMock("react-native") as {
  Platform: { OS: string };
};
const task = defineTask.mock.calls.find(
  ([name]) => name === "refresh-widgets",
)![1] as () => Promise<number>;

it.each(["ios", "android"])(
  "forgets private countdown data after remote sign-out on %s",
  async (platform) => {
    Platform.OS = platform;
    const day = { name: "Private family anniversary", month: 8, day: 9 };
    values.set("family-day", JSON.stringify(day));
    for (const key of [
      "messages",
      "place",
      "caller",
      "notifications",
      "notifications-declined",
    ]) {
      values.set(key, "private");
    }
    values.set(
      "widget-weather",
      JSON.stringify({ place: null, facts: {}, shownAt: 0 }),
    );
    values.set(
      "preferences",
      JSON.stringify({ weather: false, clockFormat: "24h" }),
    );
    values.set("family", "family-a");
    jest.mocked(fetchRoom).mockRejectedValue(new SignedOutError());
    jest.mocked(fetchOnCall).mockResolvedValue([]);

    expect(await task()).toBe(1);
    for (const key of [
      "family-day",
      "messages",
      "place",
      "caller",
      "notifications",
      "notifications-declined",
      "widget-weather",
    ]) {
      expect(values.has(key)).toBe(false);
    }
    expect(values.get("family")).toBe("family-a");
    expect(values.get("preferences")).toBe(
      JSON.stringify({ weather: false, clockFormat: "24h" }),
    );
    const timeline =
      platform === "android"
        ? [{ props: widgets.countdown.updateSnapshot.mock.calls.at(-1)![0] }]
        : widgets.countdown.updateTimeline.mock.calls.at(-1)![0];
    expect(timeline.length).toBeGreaterThan(0);
    expect(
      timeline.every(
        ({ props }: { props: { label: string } }) =>
          !props.label.includes(day.name),
      ),
    ).toBe(true);
    expect(
      timeline.some(({ props }: { props: { label: string } }) =>
        props.label.includes("New Year"),
      ),
    ).toBe(true);
  },
);

it("keeps the countdown when a background fetch fails without signing out", async () => {
  Platform.OS = "ios";
  values.clear();
  const day = { name: "Private family anniversary", month: 8, day: 9 };
  values.set("family-day", JSON.stringify(day));
  values.set("preferences", JSON.stringify({ weather: false }));
  jest.mocked(fetchRoom).mockRejectedValue(new Error("offline"));
  jest.mocked(fetchOnCall).mockResolvedValue([]);

  expect(await task()).toBe(1);
  expect(values.get("family-day")).toBe(JSON.stringify(day));
  const timeline = widgets.countdown.updateTimeline.mock.calls.at(-1)![0];
  expect(
    timeline.some(({ props }: { props: { label: string } }) =>
      props.label.includes(day.name),
    ),
  ).toBe(true);
});
