"use client";

import { useRef, useState } from "react";
import { ImagePlus } from "@/components/ui/icons";
import type { FamilyRoomView } from "@/lib/family/messages";
import { shrinkPhoto } from "@/lib/family/shrink-photo";
import { hasReadPhotoReminder, PhotoReminder } from "./photo-reminder";

/** Takes a photo or picks one, and hands over the smaller copy. */
export function PhotoPicker({
  me,
  onPick,
  onProblem,
}: {
  me: FamilyRoomView["me"];
  onPick: (photo: Blob) => void;
  onProblem: (words: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [reminding, setReminding] = useState(false);
  const [busy, setBusy] = useState(false);

  const choose = () => {
    setReminding(false);
    inputRef.current?.click();
  };

  const shrink = async (file: File) => {
    onProblem("");
    setBusy(true);
    try {
      onPick(await shrinkPhoto(file));
    } catch (error) {
      onProblem((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        aria-label="Send a photo"
        title="Send a photo"
        disabled={busy}
        onClick={() =>
          me.isGuardian || hasReadPhotoReminder(me.id)
            ? choose()
            : setReminding(true)
        }
        className="my-0.5 ml-0.5 flex size-[45px] shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:text-muted-foreground"
      >
        <ImagePlus className="size-6" aria-hidden="true" />
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        data-testid="photo-file"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // So that picking the same one again also counts.
          event.target.value = "";
          if (file) void shrink(file);
        }}
      />
      {reminding && (
        <PhotoReminder
          personId={me.id}
          onAgree={choose}
          onClose={() => setReminding(false)}
        />
      )}
    </>
  );
}
