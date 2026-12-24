"use client";

import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { SendHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFamilyAction } from "@/lib/family/use-family-room";
import { MAX_TEXT_LENGTH, type MessageKind } from "@/lib/family/messages";

const WORDS: Record<MessageKind, { label: string; send: string }> = {
  chat: { label: "Write a message", send: "Send" },
  notice: { label: "Write a notice for everyone", send: "Put up" },
};

export function Composer({ kind }: { kind: MessageKind }) {
  const act = useFamilyAction();
  const formRef = useRef<HTMLFormElement>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState("");
  const { label, send } = WORDS[kind];

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    setProblem("");
    try {
      await act("POST", "messages", { kind, text });
      setText("");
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
    <form
      ref={formRef}
      onSubmit={submit}
      className="border-t border-border bg-card px-4 pb-3 pt-3 md:pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <div role="alert" className="mx-auto max-w-2xl text-base text-error-text">
        {problem}
      </div>
      <div className="mx-auto flex max-w-2xl items-end gap-3">
        <textarea
          aria-label={label}
          placeholder={label}
          rows={1}
          maxLength={MAX_TEXT_LENGTH}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={sendOnEnter}
          className="field-sizing-content max-h-40 min-h-12 min-w-0 flex-1 resize-none rounded-3xl border border-stone-500 bg-background px-4 py-2.5 text-lg outline-none focus:ring-2 focus:ring-ring"
        />
        <Button
          type="submit"
          disabled={!text.trim() || sending}
          className="rounded-full px-5 text-lg"
        >
          <SendHorizontal className="h-5 w-5" aria-hidden="true" />
          {send}
        </Button>
      </div>
    </form>
  );
}
