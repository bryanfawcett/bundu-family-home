// On its own, because the phone app and the email don't have the website's packages.

/** What someone reads before they ask us to delete their account, everywhere. */

const DAYS = 30;
const DAY_MS = 24 * 60 * 60_000;

const day = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** The day someone asked, and the last day to have done it. */
export const deletionDays = (askedAt: string) => ({
  asked: day.format(new Date(askedAt)),
  doneBy: day.format(new Date(Date.parse(askedAt) + DAYS * DAY_MS)),
});

export const DELETION = {
  title: "Delete my account",
  whole:
    "Your account is your whole Mukoko account. It also opens Mukoko News, Events and Weather, so it is deleted there too.",
  goes: [
    "Your name, email address and everything you sign in with",
    "Your profile, with your home and work address",
    "The messages, photos and reactions you sent to your family",
    "What you reported and whom you blocked",
  ],
  stays: [
    "What others in your family wrote, also when it answers you",
    "Themes you uploaded, because your family may use them. Remove them first if you don't want that.",
    "Technical records for a week, reports of faults for up to 90 days, and backups for a while longer",
    "A note with your account number and when you asked, so that we can show we did it",
  ],
  how: `One of us does it by hand, within ${DAYS} days. You can change your mind until it is done. The parents in your family can see that you asked.`,
  sure: "Once it is done, nobody can bring your account back.",
} as const;
