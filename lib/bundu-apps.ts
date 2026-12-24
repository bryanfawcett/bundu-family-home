import {
  Calendar,
  CloudSun,
  Newspaper,
  Users,
  type Icon,
} from "@/components/ui/icons";

/**
 * The Bundu apps a person can move to: BUNDU_APPS of mzizi-registry 4.57.0
 * (n7-shell/app-switcher.tsx), so each has the same name and colour everywhere.
 */
export const BUNDU_APPS: {
  id: string;
  name: string;
  href: string;
  icon: Icon;
  /** The mineral behind its icon. */
  tone: string;
}[] = [
  {
    id: "news",
    name: "Mukoko News",
    href: "https://news.mukoko.com",
    icon: Newspaper,
    tone: "tanzanite",
  },
  {
    id: "weather",
    name: "Mukoko Weather",
    href: "https://weather.mukoko.com",
    icon: CloudSun,
    tone: "cobalt",
  },
  {
    id: "events",
    name: "Mukoko Events",
    href: "https://events.mukoko.com",
    icon: Calendar,
    tone: "malachite",
  },
  {
    id: "bundu-family",
    name: "Bundu Family",
    href: "https://home.bundu.family",
    icon: Users,
    tone: "baobab",
  },
];
