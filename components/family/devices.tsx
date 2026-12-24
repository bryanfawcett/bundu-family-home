"use client";

import { useState, type ReactNode } from "react";
import { Key } from "@/components/ui/icons";
import { SettingsCard } from "@/components/ui/settings-parts";
import { BUTTON } from "@/components/ui/styles";
import type { FamilyRoomView } from "@/lib/family/messages";
import type { SealedChat } from "@/lib/family/sealed/chat";
import type { DeviceKind } from "@/lib/family/sealed/protocol";
import { useSealedChat } from "@/lib/family/use-family-room";

const KIND: Record<DeviceKind, string> = {
  phone: "phone",
  tablet: "tablet",
  tv: "TV",
  computer: "computer",
};

function Code({ children }: { children: string }) {
  return (
    <p className="font-mono text-[1.15em] font-semibold [overflow-wrap:anywhere]">
      {children}
    </p>
  );
}

function useAct() {
  const act = useSealedChat();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const run = async (change: (chat: SealedChat) => Promise<void>) => {
    setBusy(true);
    setProblem("");
    try {
      await act(change);
    } catch {
      setProblem("That didn't work. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };
  const alert = (
    <div role="alert" className="text-destructive empty:hidden">
      {problem}
    </div>
  );
  return { run, busy, alert };
}

/** On a device that can't read the locked chat yet: why, and its code. */
export function ThisDevice({ room }: { room: FamilyRoomView }) {
  const { run, busy, alert } = useAct();
  const { seal } = room;
  let words: ReactNode;
  if (!seal) {
    words = (
      <p>The locked chat can&apos;t be opened on this device right now.</p>
    );
  } else if (seal.isOut) {
    words = (
      <>
        <p>A parent took this device out of the locked chat.</p>
        <button
          type="button"
          disabled={busy}
          onClick={() => void run((chat) => chat.askAgain())}
          className={BUTTON.primary}
        >
          Ask to come back in
        </button>
      </>
    );
  } else if (!seal.isStarted || !seal.code) {
    words = (
      <p>
        The chat is locked. It opens once a parent opens Family on their own
        phone, tablet or computer.
      </p>
    );
  } else {
    words = (
      <>
        <p>
          The chat is locked, and this device needs a parent to let it in. Show
          them this code. They find it under People, at the top of Family.
        </p>
        <Code>{seal.code}</Code>
      </>
    );
  }
  return (
    <section
      role="status"
      aria-label="Locked chat"
      className="mx-auto max-w-3xl space-y-2.5 rounded-[20px] border border-control-border bg-card p-[17px] leading-normal"
    >
      <Key className="size-6 text-primary" aria-hidden="true" />
      {words}
      {alert}
    </section>
  );
}

/** Which devices can read the locked chat. A parent lets them in and out. */
export function Devices({ room }: { room: FamilyRoomView }) {
  const { run, busy, alert } = useAct();
  const { seal, me, circle } = room;
  if (!seal) return null;
  const person = seal.me.person;
  const canChange = me.isGuardian && seal.isIn;
  const nameOf = (id: string, kind: DeviceKind) => {
    const name = circle.find((member) => member.id === id)?.name;
    return name ? `${name}'s ${KIND[kind]}` : `A ${KIND[kind]}`;
  };

  const startOver = () => {
    const sure = window.confirm(
      "Start the locked chat over? Every device has to be let in again, and older locked messages stay only where they were already read.",
    );
    if (sure) void run((chat) => chat.startOver(person));
  };

  return (
    <SettingsCard title="Devices in the locked chat">
      <p>
        Chat messages are locked on the device that writes them, and only these
        devices can open them. The board is not locked.
      </p>
      {alert}
      {canChange && seal.asking.length > 0 && (
        <ul className="space-y-5">
          {seal.asking.map((asking) => (
            <li key={asking.device} className="space-y-2.5">
              <p className="font-semibold">
                {nameOf(asking.person, asking.kind)} asks to come in
              </p>
              <Code>{asking.code}</Code>
              <p>
                Let it in only if you see the same code on that device&apos;s
                screen.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => void run((chat) => chat.letIn([asking], person))}
                className={BUTTON.primary}
              >
                The codes match, let it in
              </button>
            </li>
          ))}
        </ul>
      )}
      {seal.isIn ? (
        <ul className="space-y-3.5">
          {seal.devices.map((device) => {
            const isThis = device.device === seal.me.device;
            const name = nameOf(device.person, device.kind);
            return (
              <li
                key={device.device}
                className="flex min-h-12 items-center justify-between gap-[9px]"
              >
                <span>
                  {name}
                  {isThis && " (this one)"}
                </span>
                {canChange && !isThis && (
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Take out ${name}`}
                    onClick={() => {
                      if (window.confirm(`Take out ${name}?`)) {
                        void run((chat) => chat.takeOut([device], person));
                      }
                    }}
                    className={BUTTON.outline}
                  >
                    Take out
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <ThisDevice room={room} />
      )}
      {seal.familyCode && (
        <div className="space-y-2.5">
          <p>
            Every device in the chat shows the same family code. If one shows
            another, tell a parent.
          </p>
          <Code>{seal.familyCode}</Code>
        </div>
      )}
      {me.isGuardian && !seal.isIn && seal.isStarted && (
        <div className="space-y-2.5">
          <p>No parent&apos;s device left that can let this one in?</p>
          <button
            type="button"
            disabled={busy}
            onClick={startOver}
            className={BUTTON.outline}
          >
            Start the locked chat over
          </button>
        </div>
      )}
    </SettingsCard>
  );
}
