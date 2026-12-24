"use client";

// AddressForm from mzizi-registry 4.61.0 (n13-identity/mzizi-profile-parts), without
// "Use my location": that would send someone's exact position to find the words for it.

import * as React from "react";

import {
  SaveStatus,
  useSaveProgress,
} from "@/components/ui/mzizi-profile-card";
import { BUTTON, INPUT } from "@/components/ui/styles";

export interface ProfilePartState {
  loading?: boolean;
  failed?: boolean;
  onRetry?: () => void;
}

/** Loading or failed, in place of a part's content. */
function PartState({
  what,
  loading,
  failed,
  onRetry,
  children,
}: ProfilePartState & {
  /** What is being read, as in "Your devices". */
  what: string;
  children: React.ReactNode;
}) {
  if (loading)
    return (
      <div role="status" data-slot="profile-loading">
        <span data-slot="profile-spoken">Loading. {what}</span>
        <span aria-hidden="true" data-slot="profile-bone" />
        <span aria-hidden="true" data-slot="profile-bone" />
      </div>
    );
  if (failed)
    return (
      <div role="alert" data-slot="profile-failed" data-remote-row="">
        <p>{what} did not load.</p>
        {onRetry && (
          <button type="button" className={BUTTON.outline} onClick={onRetry}>
            Try again
          </button>
        )}
      </div>
    );
  return children;
}

/** One address as one field. Save shows only once it changed. */
export function AddressForm({
  label,
  value = "",
  onSave,
  onRemove,
  description,
  className,
  ...state
}: ProfilePartState & {
  /** "Home address" or "Work address". */
  label: string;
  value?: string;
  onSave: (address: string) => void | Promise<unknown>;
  /** Draws "Remove" while there is an address. */
  onRemove?: () => void | Promise<unknown>;
  /** Who can see it, in the app's words. */
  description?: string;
  className?: string;
}) {
  const id = React.useId();
  const [draft, setDraft] = React.useState(value);
  const [saved, setSaved] = React.useState(value);
  const [sent, setSent] = React.useState<{ text: string; before: string }>();
  const { progress, saving, run, clear } = useSaveProgress();
  // Follow the app's value when it changes, without losing what is being typed.
  if (saved !== value) {
    setSaved(value);
    if (draft === saved) setDraft(value);
  }
  // An app may tidy the address: once it is saved, the first new value takes the place of what was sent.
  if (sent && sent.before !== value) {
    setSent(undefined);
    if (draft.trim() === sent.text) setDraft(value);
  }
  const clean = draft.trim();

  return (
    <PartState
      {...state}
      what={`Your ${label.charAt(0).toLowerCase()}${label.slice(1)}`}
    >
      <form
        data-slot="address-form"
        className={className}
        onSubmit={(event) => {
          event.preventDefault();
          if (!clean || clean === value || saving) return;
          void run(
            () => onSave(clean),
            "Saved",
            "The address was not saved. Try again.",
          ).then((ok) => ok && setSent({ text: clean, before: value }));
        }}
      >
        <label htmlFor={id}>{label}</label>
        <input
          id={id}
          type="text"
          className={INPUT}
          autoComplete="street-address"
          aria-describedby={description ? `${id}-hint` : undefined}
          value={draft}
          readOnly={saving}
          onChange={(event) => {
            setDraft(event.target.value);
            if (!saving) clear();
          }}
        />
        {description && (
          <p id={`${id}-hint`} data-slot="profile-hint">
            {description}
          </p>
        )}
        <div data-slot="profile-actions">
          {clean !== "" && clean !== value && (
            <button type="submit" className={BUTTON.primary} disabled={saving}>
              Save
            </button>
          )}
          {onRemove && value && (
            <button
              type="button"
              className={BUTTON.outline}
              disabled={saving}
              onClick={async () => {
                if (
                  await run(
                    onRemove,
                    "The address is removed",
                    "It was not removed. Try again.",
                  )
                )
                  setDraft("");
              }}
            >
              Remove
            </button>
          )}
        </div>
        <SaveStatus progress={progress} />
      </form>
    </PartState>
  );
}
