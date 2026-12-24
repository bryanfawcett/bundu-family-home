"use client";

import type { ReactNode } from "react";
import { BookOpen, Check, CircleUser, LogOut } from "lucide-react";
import {
  ActionRow,
  BUTTON,
  SettingsCard,
  SettingsRows,
} from "@/components/ui/settings-parts";
import { signOut } from "@/lib/auth/sign-out";
import type { FamilyRoomView } from "@/lib/family/messages";
import { useFamilyStatus } from "@/lib/family/status";

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-base text-muted-foreground">{label}</dt>
      <dd className="font-semibold [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

const names = new Intl.ListFormat("en", { type: "conjunction" });

/** Who is signed in here, who is in their family, and where to go next. */
export function FamilyStatusCards({ room }: { room?: FamilyRoomView }) {
  const { data: status, isError } = useFamilyStatus();
  // Once someone is in, the family's own circle knows best.
  const isParent = room?.me.joined ? room.me.isGuardian : status?.isParent;
  const here = room?.me.joined
    ? room.circle.map(({ name }) => name)
    : status?.here;
  const waiting = status?.waiting ?? [];
  const nickname = room?.circle.find(({ id }) => id === room.me.id)?.name;

  return (
    <div className="mzizi-page space-y-5 text-[1.0625rem] text-foreground">
      <SettingsCard title="You">
        {!status ? (
          <p>
            {isError
              ? "Who is signed in can't be shown right now."
              : "Looking up who is signed in…"}
          </p>
        ) : (
          <dl className="space-y-3">
            {(nickname ?? status.name) && (
              <Fact label="Name">{nickname ?? status.name}</Fact>
            )}
            <Fact label="Signed in as">
              {status.email ?? "Can't be shown right now"}
            </Fact>
            {status.familyName && (
              <Fact label="Family">{status.familyName}</Fact>
            )}
            <Fact label="Role">{isParent ? "Parent" : "Family member"}</Fact>
          </dl>
        )}
        {status && (
          <p>
            {isParent
              ? "You can take down anyone's message, and turn writing off for someone."
              : "Are you a parent? Ask the person who set up your family to make you one."}
          </p>
        )}
      </SettingsCard>

      {here && (
        <SettingsCard title="Who is in">
          {here.length > 0 ? (
            <ul className="flex flex-wrap gap-2.5">
              {here.map((name, i) => (
                <li
                  key={i}
                  className="rounded-full border border-control-border bg-background px-4 py-1.5 font-medium"
                >
                  {name}
                </li>
              ))}
            </ul>
          ) : (
            <p>Nobody yet. A parent goes first, then everyone else.</p>
          )}
          {waiting.length > 0 && <p>Waiting: {names.format(waiting)}</p>}
        </SettingsCard>
      )}

      <SettingsCard title="More">
        <SettingsRows>
          <ActionRow
            icon={BookOpen}
            label="How family messages work"
            href="/help/family-messages"
          />
          <ActionRow icon={CircleUser} label="Your profile" href="/profile" />
          <ActionRow
            icon={LogOut}
            label="Sign out"
            onSelect={() => void signOut()}
          />
        </SettingsRows>
      </SettingsCard>
    </div>
  );
}

function Step({ done, children }: { done?: boolean; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden="true"
        className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border ${done ? "border-primary bg-primary text-primary-foreground" : "border-control-border"}`}
      >
        {done && <Check className="size-4" strokeWidth={3} />}
      </span>
      <span>
        {done && <span className="sr-only">Done: </span>}
        {children}
      </span>
    </li>
  );
}

/** They have given their name, but no parent has opened the family yet. */
export function WaitingForParent() {
  const { data: status } = useFamilyStatus();
  return (
    <div className="overflow-y-auto">
      <div className="mx-auto max-w-lg space-y-6 p-6 text-lg leading-normal">
        <div role="status" className="space-y-4">
          <h2 className="text-2xl">A parent goes first</h2>
          <p>
            The family chat and board open when the first parent comes in. You
            are ready, so there is nothing more for you to do.
          </p>
        </div>
        <ol className="mzizi-page space-y-3.5">
          <Step done>You signed in and gave your name.</Step>
          <Step>
            A parent opens Family on their own phone, signs in as themselves and
            gives their name.
          </Step>
          <Step>
            This page lets you in by itself. Leave it open, or come back later.
          </Step>
        </ol>
        {status?.isParent && (
          <div className="mzizi-page space-y-4 rounded-[14px] border border-control-border bg-card p-5">
            <p>
              You are signed in as a parent, so the family should open for you.
              If this page stays, sign out and sign in again.
            </p>
            <button
              type="button"
              onClick={() => void signOut()}
              className={BUTTON.primary}
            >
              Sign out and try again
            </button>
          </div>
        )}
        <FamilyStatusCards />
      </div>
    </div>
  );
}
