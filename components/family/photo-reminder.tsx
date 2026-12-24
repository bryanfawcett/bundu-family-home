"use client";

import { BUTTON } from "@/components/ui/styles";
import { Dialog, DialogContent } from "@/components/ui/dialog";

const key = (personId: string) => `bundu-photo-reminder-${personId}`;

/** Whether this person has read it on this device. */
export function hasReadPhotoReminder(personId: string): boolean {
  try {
    return localStorage.getItem(key(personId)) !== null;
  } catch {
    return false;
  }
}

/** What a child reads before their first photo. */
export function PhotoReminder({
  personId,
  onAgree,
  onClose,
}: {
  personId: string;
  onAgree: () => void;
  onClose: () => void;
}) {
  const agree = () => {
    try {
      localStorage.setItem(key(personId), "read");
    } catch {
      // Then it shows again next time.
    }
    onAgree();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      aria-labelledby="photo-reminder-title"
      className="max-w-md border-border bg-card text-lg leading-normal text-foreground"
    >
      <DialogContent className="space-y-4">
        <h2 id="photo-reminder-title" className="text-2xl">
          Before you send a photo
        </h2>
        <ul className="list-disc space-y-2 pl-6">
          <li>Everyone in your family can see it.</li>
          <li>Ask the people in it if they are happy with that.</li>
          <li>
            Don&apos;t show your address, your school&apos;s name or a password.
          </li>
          <li>You can remove it, but someone may already have saved a copy.</li>
        </ul>
        <p>Not sure? Ask a parent first.</p>
        <div className="flex flex-wrap gap-[9px]">
          <button
            type="button"
            onClick={agree}
            className={`${BUTTON.primary} flex-1`}
          >
            Choose a photo
          </button>
          <button
            type="button"
            onClick={onClose}
            className={`${BUTTON.outline} flex-1`}
          >
            Go back
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
