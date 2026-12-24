/** Class names from Mzizi, on their own so that server pages can use them too. */

export const RING =
  "outline-none focus-visible:ring-4 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const CONTROL = `inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 font-semibold disabled:opacity-60 ${RING}`;

export const BUTTON = {
  primary: `${CONTROL} bg-primary text-primary-foreground`,
  outline: `${CONTROL} border border-control-border bg-background text-foreground hover:bg-muted`,
  destructive: `${CONTROL} bg-destructive text-destructive-foreground`,
};

export const INPUT = `min-h-12 min-w-0 rounded-full border border-control-border bg-background px-4 text-foreground placeholder:text-muted-foreground ${RING}`;

/** More than one line, so not a pill. */
export const TEXTAREA = `block w-full rounded-[17px] border border-control-border bg-background px-4 py-3 text-foreground ${RING}`;

/** The way up from a page that belongs to another one. */
export const BACK_LINK =
  "-ml-2 inline-flex min-h-[45px] items-center gap-1 rounded-full pr-4 font-semibold text-primary outline-none focus-visible:ring-4 focus-visible:ring-ring";

export const LINK = "font-semibold text-primary underline";
export const LIST = "list-disc space-y-3 pl-[1.4em]";
export const STEPS = "list-decimal space-y-3 pl-[1.4em]";
