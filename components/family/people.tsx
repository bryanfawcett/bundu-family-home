"use client";

import { useState } from "react";
import { useFamilyAction } from "@/lib/family/use-family-room";
import type { FamilyRoomView } from "@/lib/family/messages";
import { Devices } from "./devices";
import { FamilyStatusCards } from "./family-status";
import { Reported } from "./reported";

/** Who is in the family. A parent can also turn someone's writing off or on. */
export function People({ room }: { room: FamilyRoomView }) {
  return (
    <div className="mx-auto w-full max-w-lg space-y-6 overflow-y-auto p-6 text-lg leading-normal">
      <Reported room={room} />
      {room.me.isGuardian && <Writing room={room} />}
      <Devices room={room} />
      <FamilyStatusCards room={room} />
    </div>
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
    <div className="space-y-4">
      <div role="alert" className="text-base text-error-text">
        {problem}
      </div>
      <h2 className="text-2xl">Who can write</h2>
      <p>
        Someone you turn off can still read. You can remove anyone&apos;s
        message: press it, then press Remove.
      </p>
      {others.length === 0 && (
        <p>
          Nobody else has joined yet. Ask them to open this page on their own
          phone or tablet and give their name.
        </p>
      )}
      <ul className="space-y-3">
        {others.map(({ id, name, canWrite }) => (
          <li key={id}>
            <button
              type="button"
              role="switch"
              aria-checked={canWrite}
              onClick={() => change({ id, canWrite: !canWrite })}
              className="flex min-h-12 w-full items-center justify-between gap-4 rounded-xl border border-stone-500 bg-card px-4 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {name}
              <span aria-hidden="true" className="font-semibold">
                {canWrite ? "On" : "Off"}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
