import type { ComponentType, SVGProps } from "react";
import { ICON_PATHS, ICON_STROKE, type IconName } from "@/lib/icons";

/** Every icon of the website. Import them from here, never from a package. */
export type Icon = ComponentType<SVGProps<SVGSVGElement>>;

/** Hidden from screen readers, because words stand next to it or label it. */
function icon(name: IconName): Icon {
  function Glyph(props: SVGProps<SVGSVGElement>) {
    return (
      <svg
        width={24}
        height={24}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={ICON_STROKE}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        data-icon={name}
        {...props}
      >
        <path d={ICON_PATHS[name]} />
      </svg>
    );
  }
  Glyph.displayName = name;
  return Glyph;
}

export const ArrowDown = icon("arrow-down");
export const ArrowLeft = icon("arrow-left");
export const ArrowUp = icon("arrow-up");
export const BookOpen = icon("book-open");
export const Calendar = icon("calendar");
export const Camera = icon("camera");
export const Check = icon("check");
export const ChevronLeft = icon("chevron-left");
export const ChevronRight = icon("chevron-right");
export const Clock = icon("clock");
export const Cloud = icon("cloud");
export const CloudSun = icon("cloud-sun");
export const Download = icon("download");
export const Edit = icon("edit");
export const Flame = icon("flame");
export const Grid = icon("grid");
export const House = icon("home");
export const Info = icon("info");
export const Key = icon("key");
export const LogOut = icon("log-out");
export const MapPin = icon("map-pin");
export const Maximize = icon("maximize");
export const MessageCircle = icon("message-circle");
export const Mic = icon("mic");
export const Monitor = icon("monitor");
export const Moon = icon("moon");
export const Newspaper = icon("newspaper");
export const Palette = icon("palette");
export const PanelLeft = icon("panel-left");
export const Pencil = icon("pencil");
export const Phone = icon("phone");
export const Search = icon("search");
export const Settings = icon("settings");
export const ShieldCheck = icon("shield-check");
export const Smartphone = icon("smartphone");
export const Star = icon("star");
export const Sun = icon("sun");
export const Trash = icon("trash");
export const TrendingUp = icon("trending-up");
export const Upload = icon("upload");
export const User = icon("user");
export const Users = icon("users");
export const Video = icon("video");
export const X = icon("close");

// TODO(mzizi): Mzizi has not drawn these yet. Swap each one when it has.
export {
  Ban,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  Flag,
  ImagePlus,
  MicOff,
  PhoneOff,
  Pin,
  Reply,
  VideoOff,
} from "lucide-react";
