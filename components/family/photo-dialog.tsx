"use client";

import { BUTTON } from "@/components/ui/styles";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { wordsOf, type FamilyMessage } from "@/lib/family/messages";
import { MessagePhoto } from "./photo";

/** A photo as large as the screen allows. */
export function PhotoDialog({
  message,
  onClose,
}: {
  message: FamilyMessage;
  onClose: () => void;
}) {
  return (
    <Dialog
      open
      onClose={onClose}
      aria-label={`Photo from ${message.author.name}`}
      className="w-auto border-border bg-card text-lg leading-normal text-foreground"
    >
      <DialogContent className="space-y-3.5 p-3.5">
        <MessagePhoto message={message} className="mx-auto max-h-[70dvh]" />
        {wordsOf(message) && (
          <p className="[overflow-wrap:anywhere]">{wordsOf(message)}</p>
        )}
        <button
          type="button"
          onClick={onClose}
          className={`${BUTTON.outline} w-full`}
        >
          Close
        </button>
      </DialogContent>
    </Dialog>
  );
}
