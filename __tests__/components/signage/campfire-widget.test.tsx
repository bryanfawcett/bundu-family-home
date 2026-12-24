import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { CampfireWidget } from "@/components/signage/widgets/campfire-widget";
import { ON_CALL_PATH } from "@/lib/calls/protocol";
import type { FamilyRoomView } from "@/lib/family/messages";

const tari = { id: "1", name: "Tari" };
const rudo = { id: "2", name: "Rudo" };

const asJson = (data: unknown) => ({
  ok: true,
  status: 200,
  json: async () => ({ data }),
});

function show(
  room: Partial<FamilyRoomView>,
  { tvApp = true, onCall = [] as string[] } = {},
) {
  const view: FamilyRoomView = {
    me: {
      id: "1",
      joined: true,
      isWaiting: false,
      isGuardian: false,
      canWrite: true,
    },
    chat: [],
    hasEarlierChat: false,
    notices: [],
    circle: [tari, rudo],
    members: [],
    ...room,
  };
  global.fetch = jest.fn(async (url: string) =>
    asJson(url === ON_CALL_PATH ? { names: onCall } : view),
  ) as unknown as typeof fetch;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CampfireWidget tvApp={tvApp} />
    </QueryClientProvider>,
  );
  return screen.findByRole("region", { name: "Family campfire" });
}

const said = (id: string, text: string, hour: number, author = tari) => ({
  id,
  kind: "chat" as const,
  text,
  dateCreated: `2026-12-24T${hour}:00:00Z`,
  author,
});
const notice = {
  ...said("n", "Braai on Saturday", 10, rudo),
  kind: "notice" as const,
};

it("puts the family around the fire, with the newest notice always in sight", async () => {
  const chat = Array.from({ length: 13 }, (_, i) =>
    said(`${i}`, `Message ${i}`, 11),
  );
  const panel = await show({ notices: [notice], chat });
  const [people, messages] = within(panel).getAllByRole("list");
  expect(within(people).getByText("Rudo")).toBeInTheDocument();
  expect(panel).toHaveTextContent("Rudo Braai on Saturday");
  expect(within(messages).getAllByRole("listitem")[0]).toHaveTextContent(
    "Message 12",
  );
  // Nobody can write from a TV.
  expect(within(panel).queryByRole("link")).toBeNull();
});

it("leads to writing and to the call in a browser", async () => {
  const panel = await show(
    { notices: [notice], chat: [said("a", "Morning", 11)] },
    { tvApp: false, onCall: ["Rudo"] },
  );
  expect(
    within(panel).getByRole("link", { name: "Write a message" }),
  ).toHaveAttribute("href", "/family");
  expect(await within(panel).findByText("Rudo is on a call")).toBeVisible();
  expect(within(panel).getByRole("link", { name: "Join" })).toHaveAttribute(
    "href",
    "/calls",
  );
});

it("says how to start when nobody has spoken", async () => {
  expect(await show({})).toHaveTextContent("phone or tablet to start");
});
