/** What the display and the apps' Home page can show, as settings name it. */
export const WIDGETS = [
  {
    id: "weather",
    label: "Weather",
    description: "The weather at your place.",
  },
  { id: "clock", label: "Clock", description: "The time and the date." },
  {
    id: "news",
    label: "News headlines",
    description: "Not written for children, so it starts off.",
  },
  {
    id: "messages",
    label: "Family campfire",
    description: "The newest messages and notices.",
  },
] as const;
