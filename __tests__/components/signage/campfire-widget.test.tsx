import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { CampfireWidget } from "@/components/signage/widgets/campfire-widget";
import type { FamilyRoomView } from "@/lib/family/messages";

const tari = { id: "1", name: "Tari" };
const rudo = { id: "2", name: "Rudo" };

function show(room: Partial<FamilyRoomView>) {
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
    waiting: [],
    ...room,
  };
  global.fetch = jest.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => ({ data: view }),
  })) as unknown as typeof fetch;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CampfireWidget />
    </QueryClientProvider>,
  );
  return screen.findByRole("region", { name: "Family campfire" });
}

it("puts the family around the fire, with chat and board as one", async () => {
  const fire = within(
    await show({
      notices: [
        {
          id: "n",
          kind: "notice",
          text: "Braai on Saturday",
          dateCreated: "2026-12-24T09:00:00Z",
          author: rudo,
        },
      ],
      chat: [
        {
          id: "a",
          kind: "chat",
          text: "Morning",
          dateCreated: "2026-12-24T08:00:00Z",
          author: tari,
        },
        {
          id: "b",
          kind: "chat",
          text: "I will bring salad",
          dateCreated: "2026-12-24T10:00:00Z",
          author: tari,
        },
      ],
    }),
  );
  const [people, messages] = fire.getAllByRole("list");
  expect(within(people).getByText("Rudo")).toBeInTheDocument();
  expect(
    within(messages)
      .getAllByRole("listitem")
      .map((item) => item.querySelector("p")?.textContent),
  ).toEqual(["I will bring salad", "Braai on Saturday", "Morning"]);
  expect(messages).toHaveTextContent("on the board");
});

it("says how to start when nobody has spoken", async () => {
  expect(await show({})).toHaveTextContent("phone or tablet to start");
});
