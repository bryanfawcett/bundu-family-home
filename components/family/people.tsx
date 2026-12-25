"use client";

import { useState } from "react";
import { PageBody } from "@/components/layout/reading-page";
import {
  SettingsCard,
  SettingsRows,
  ToggleRow,
} from "@/components/ui/settings-parts";
import { useFamilyAction } from "@/lib/family/use-family-room";
import type { FamilyRoomView } from "@/lib/family/messages";
import { Blocked } from "./blocked";
import { Devices } from "./devices";
import { FamilyStatusCards } from "./family-status";
import { Leaving } from "./leaving";
import { Reported } from "./reported";

/** Who is in the family. A parent also sets who may write and send photos. */
export function People({
  room,
  onBack,
}: {
  room: FamilyRoomView;
  onBack: () => void;
}) {
  return (
    <PageBody
      title="People"
      back={{ label: "Chat and board", onSelect: onBack }}
    >
      <Reported room={room} />
      <Leaving room={room} />
      {room.me.isGuardian && (
        <>
          <Allowed what="canWrite" room={room} />
          {typeof room.sealedFor !== "string" && (
            <Allowed what="canSendPhotos" room={room} />
          )}
        </>
      )}
      <Blocked room={room} />
      <Devices room={room} />
      <FamilyStatusCards room={room} />
    </PageBody>
  );
}

const SWITCHES = {
  canWrite: {
    title: "Who can write",
    about:
      "Someone you turn off can still read. You can remove anyone's message: press it, then press Remove.",
  },
  canSendPhotos: {
    title: "Who can send photos",
    about:
      "It starts off for everyone but parents. Only your family can see the photos, and removing one deletes it.",
  },
} as const;

/** What a parent may turn off or on for each of the others. */
function Allowed({
  what,
  room,
}: {
  what: keyof typeof SWITCHES;
  room: FamilyRoomView;
}) {
  const act = useFamilyAction();
  const [problem, setProblem] = useState("");
  const { title, about } = SWITCHES[what];
  const others = room.members.filter(({ id }) => id !== room.me.id);

  const change = (id: string, isOn: boolean) => {
    setProblem("");
    act("PUT", "members", { id, [what]: isOn }).catch((error: Error) =>
      setProblem(error.message),
    );
  };

  return (
    <SettingsCard title={title} description={about}>
      <div role="alert" className="text-destructive empty:hidden">
        {problem}
      </div>
      {others.length === 0 ? (
        <p>
          Nobody else has joined yet. Ask them to open this page on their own
          phone or tablet and give their name.
        </p>
      ) : (
        <SettingsRows>
          {others.map((member) => (
            <ToggleRow
              key={member.id}
              label={member.name}
              checked={!!member[what]}
              onChange={() => change(member.id, !member[what])}
            />
          ))}
        </SettingsRows>
      )}
    </SettingsCard>
  );
}
