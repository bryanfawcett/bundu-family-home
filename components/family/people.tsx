"use client";

import { useState } from "react";
import { useFamilyAction } from "@/lib/family/use-family-room";
import type { FamilyRoomView } from "@/lib/family/messages";
import { Devices } from "./devices";
import { FamilyStatusCards } from "./family-status";
import { Reported } from "./reported";

/** Who is in the family. A parent also sets who may write and send photos. */
export function People({ room }: { room: FamilyRoomView }) {
  return (
    <div className="mx-auto w-full max-w-lg space-y-6 overflow-y-auto p-6 text-lg leading-normal">
      <Reported room={room} />
      {room.me.isGuardian && (
        <>
          <Allowed what="canWrite" room={room} />
          {typeof room.sealedFor !== "string" && (
            <Allowed what="canSendPhotos" room={room} />
          )}
        </>
      )}
      <Devices room={room} />
      <FamilyStatusCards room={room} />
    </div>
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
    <section className="space-y-4">
      <div role="alert" className="text-base text-error-text">
        {problem}
      </div>
      <h2 className="text-2xl">{title}</h2>
      <p>{about}</p>
      {others.length === 0 && (
        <p>
          Nobody else has joined yet. Ask them to open this page on their own
          phone or tablet and give their name.
        </p>
      )}
      <ul aria-label={title} className="space-y-3">
        {others.map((member) => (
          <li key={member.id}>
            <button
              type="button"
              role="switch"
              aria-checked={!!member[what]}
              onClick={() => change(member.id, !member[what])}
              className="flex min-h-12 w-full items-center justify-between gap-4 rounded-xl border border-stone-500 bg-card px-4 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {member.name}
              <span aria-hidden="true" className="font-semibold">
                {member[what] ? "On" : "Off"}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
