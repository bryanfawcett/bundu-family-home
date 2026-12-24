"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { ArrowUp, X } from "@/components/ui/icons";
import { useFamilyAction } from "@/lib/family/use-family-room";
import {
  MAX_TEXT_LENGTH,
  type FamilyMessage,
  type FamilyRoomView,
  type MessageKind,
} from "@/lib/family/messages";
import { hasRudeWord, RUDE_WORD } from "@/lib/family/word-filter";
import { PhotoPicker } from "./photo-picker";

const WORDS: Record<MessageKind, { label: string; send: string }> = {
  chat: { label: "Write a message", send: "Send" },
  notice: { label: "Write a notice for everyone", send: "Put up" },
};

/** The box to write in. It grows with what is written, up to five lines. */
export function Composer({
  kind,
  me,
  seal,
  replyTo,
  onCancelReply,
  onTyping,
  onSent,
}: {
  kind: MessageKind;
  me: FamilyRoomView["me"];
  /** In a sealed chat: makes the text one that only the family can read. */
  seal?: (text: string) => Promise<string>;
  /** The message they are answering. */
  replyTo?: FamilyMessage;
  onCancelReply?: () => void;
  onTyping?: () => void;
  onSent: () => void;
}) {
  const act = useFamilyAction();
  const formRef = useRef<HTMLFormElement>(null);
  const [text, setText] = useState("");
  /** The photo to send, and an address to show it at until then. */
  const [photo, setPhoto] = useState<{ file: Blob; url: string }>();
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState("");
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const { label, send } = WORDS[kind];

  useEffect(() => {
    if (replyTo) boxRef.current?.focus();
  }, [replyTo]);

  useEffect(() => {
    if (!photo) return;
    boxRef.current?.focus();
    return () => URL.revokeObjectURL(photo.url);
  }, [photo]);

  const canSend = !!text.trim() || !!photo;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSend || sending) return;
    if (hasRudeWord(text)) return setProblem(RUDE_WORD);
    setSending(true);
    setProblem("");
    try {
      if (photo) {
        const form = new FormData();
        form.set("photo", photo.file, "photo.jpg");
        form.set("text", text);
        if (replyTo) form.set("replyTo", replyTo.id);
        await act("POST", "photos", form);
      } else {
        await act("POST", "messages", {
          kind,
          text: seal ? await seal(text.trim()) : text,
          replyTo: replyTo?.id,
        });
      }
      setText("");
      setPhoto(undefined);
      onSent();
    } catch (error) {
      // What they wrote stays in the box, ready to send again.
      setProblem((error as Error).message);
    } finally {
      setSending(false);
    }
  };

  const sendOnEnter = (event: KeyboardEvent) => {
    // Enter also picks a suggestion in some keyboards; that must not send.
    if (event.key !== "Enter" || event.shiftKey) return;
    if (event.nativeEvent.isComposing) return;
    event.preventDefault();
    formRef.current?.requestSubmit();
  };

  return (
    <form ref={formRef} onSubmit={submit} className="px-3 pb-2.5 pt-[7px]">
      <div
        role="alert"
        className="mx-auto max-w-3xl text-base text-destructive"
      >
        {problem}
      </div>
      {replyTo && (
        <div className="mx-auto mb-[7px] flex max-w-3xl items-center rounded-2xl border-l-4 border-primary bg-card pl-3.5">
          <p className="min-w-0 flex-1 truncate text-base">
            <span className="font-semibold">Answer {replyTo.author.name}:</span>{" "}
            {replyTo.text}
          </p>
          <button
            type="button"
            aria-label="Don't answer it"
            onClick={onCancelReply}
            className="flex size-[45px] shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
      )}
      {photo && (
        <div className="mx-auto mb-[7px] flex max-w-3xl items-start justify-between rounded-2xl bg-card p-[7px]">
          {/* eslint-disable-next-line @next/next/no-img-element -- it is still only on this device */}
          <img
            src={photo.url}
            alt="The photo you are about to send"
            className="max-h-36 max-w-[70%] rounded-xl object-contain"
          />
          <button
            type="button"
            aria-label="Don't send this photo"
            onClick={() => setPhoto(undefined)}
            className="flex size-[45px] shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
      )}
      <div className="mx-auto flex max-w-3xl items-end rounded-[1.625rem] border border-control-border bg-card focus-within:ring-2 focus-within:ring-ring">
        {kind === "chat" && me.canSendPhotos && (
          <PhotoPicker
            me={me}
            onPick={(file) =>
              setPhoto({ file, url: URL.createObjectURL(file) })
            }
            onProblem={setProblem}
          />
        )}
        <textarea
          ref={boxRef}
          aria-label={label}
          placeholder={label}
          rows={1}
          maxLength={MAX_TEXT_LENGTH}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            onTyping?.();
          }}
          onKeyDown={sendOnEnter}
          className="field-sizing-content max-h-36 min-h-[50px] min-w-0 flex-1 resize-none bg-transparent py-3 pl-[17px] pr-2.5 [button~&]:pl-1.5 leading-normal outline-none placeholder:text-muted-foreground"
        />
        <button
          type="submit"
          aria-label={send}
          title={send}
          disabled={!canSend || sending}
          className="m-0.5 flex size-[45px] shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:bg-muted disabled:text-muted-foreground"
        >
          <ArrowUp className="size-6" aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
