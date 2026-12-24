"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useFamilyAction } from "@/lib/family/use-family-room";
import type { FamilyRoomView } from "@/lib/family/messages";

/** Where a parent lets people in, and turns their writing off or on. */
export function People({ room }: { room: FamilyRoomView }) {
  const act = useFamilyAction();
  const [problem, setProblem] = useState("");
  const others = room.members.filter(({ id }) => id !== room.me.id);

  const change = (method: "POST" | "PUT", body: object) => {
    setProblem("");
    act(method, "members", body).catch((error: Error) =>
      setProblem(error.message),
    );
  };

  return (
    <div className="mx-auto w-full max-w-lg space-y-4 overflow-y-auto p-6 text-lg leading-normal">
      <div role="alert" className="text-base text-error-text">
        {problem}
      </div>
      {room.waiting.length > 0 && (
        <section className="space-y-3 rounded-xl bg-purple-100 p-5">
          <h2 className="text-2xl">Waiting to join</h2>
          <p>Only let in people you know. They will see every message.</p>
          <ul className="space-y-3">
            {room.waiting.map(({ id, name }) => (
              <li key={id} className="flex items-center justify-between gap-4">
                <span className="[overflow-wrap:anywhere]">{name}</span>
                <Button
                  onClick={() => change("POST", { id })}
                  className="shrink-0 text-lg"
                >
                  Let in<span className="sr-only"> {name}</span>
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <h2 className="text-2xl">Who can write</h2>
      <p>
        Someone you turn off can still read. You can remove anyone&apos;s
        message with the Remove button under it.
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
              onClick={() => change("PUT", { id, canWrite: !canWrite })}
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
