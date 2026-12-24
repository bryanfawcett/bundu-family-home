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
import { Devices } from "./devices";
import { FamilyStatusCards } from "./family-status";

/** Who is in the family. A parent can also turn someone's writing off or on. */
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
      {room.me.isGuardian && <Writing room={room} />}
      <Devices room={room} />
      <FamilyStatusCards room={room} />
    </PageBody>
  );
}

function Writing({ room }: { room: FamilyRoomView }) {
  const act = useFamilyAction();
  const [problem, setProblem] = useState("");
  const others = room.members.filter(({ id }) => id !== room.me.id);

  const change = (body: object) => {
    setProblem("");
    act("PUT", "members", body).catch((error: Error) =>
      setProblem(error.message),
    );
  };

  return (
    <SettingsCard
      title="Who can write"
      description="Someone you turn off can still read. You can remove anyone's message: press it, then press Remove."
    >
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
          {others.map(({ id, name, canWrite }) => (
            <ToggleRow
              key={id}
              label={name}
              checked={canWrite}
              onChange={() => change({ id, canWrite: !canWrite })}
            />
          ))}
        </SettingsRows>
      )}
    </SettingsCard>
  );
}
