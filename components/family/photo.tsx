import type { FamilyMessage } from "@/lib/family/messages";
import { PHOTO_TEXT } from "@/lib/family/messages";
import { cn } from "@/lib/utils";

/** The words with a message. A photo without any has none to show. */
export const wordsOf = ({ photo, text }: FamilyMessage) =>
  photo && text === PHOTO_TEXT ? "" : text;

/** A message's photo. Its place is kept while it loads. */
export function MessagePhoto({
  message,
  className,
}: {
  message: FamilyMessage;
  className?: string;
}) {
  const { photo, author } = message;
  if (!photo) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- it needs the sign-in, which an image service doesn't have
    <img
      src={`/api/family/photos?id=${encodeURIComponent(photo.id)}`}
      alt={`Photo from ${author.name}`}
      width={photo.width}
      height={photo.height}
      loading="lazy"
      className={cn("h-auto w-auto max-w-full object-contain", className)}
    />
  );
}
