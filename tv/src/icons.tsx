import type { ComponentProps, ComponentType } from "react";
import Svg, { Path } from "react-native-svg";
import { ICON_PATHS, ICON_STROKE, type IconName } from "../../lib/icons";

/**
 * Every icon of the apps, under the same names as on the website
 * (components/ui/icons.tsx). Import them from here, never from a package.
 */
export type Icon = ComponentType<{
  size: number;
  color: string;
  /** Colours it in. */
  fill?: string;
}>;

function icon(name: IconName): Icon {
  function Glyph({ size, color, fill = "none" }: ComponentProps<Icon>) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill={fill}>
        <Path
          d={ICON_PATHS[name]}
          stroke={color}
          strokeWidth={ICON_STROKE}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }
  Glyph.displayName = name;
  return Glyph;
}

export const ArrowDown = icon("arrow-down");
export const ArrowLeft = icon("arrow-left");
export const BookOpen = icon("book-open");
export const Check = icon("check");
export const CheckCircle = icon("check-circle");
export const ChevronLeft = icon("chevron-left");
export const ChevronRight = icon("chevron-right");
export const Cloud = icon("cloud");
export const CloudSun = icon("cloud-sun");
export const Download = icon("download");
export const Flame = icon("flame");
export const House = icon("home");
export const Info = icon("info");
export const Key = icon("key");
export const LogOut = icon("log-out");
export const Mail = icon("mail");
export const MessageCircle = icon("message-circle");
export const Mic = icon("mic");
export const Monitor = icon("monitor");
export const Moon = icon("moon");
export const Palette = icon("palette");
export const PanelLeft = icon("panel-left");
export const Phone = icon("phone");
export const Search = icon("search");
export const Send = icon("send");
export const Settings = icon("settings");
export const ShieldCheck = icon("shield-check");
export const Star = icon("star");
export const Sun = icon("sun");
export const Trash = icon("trash");
export const TrendingUp = icon("trending-up");
export const User = icon("user");
export const UserX = icon("user-x");
export const Users = icon("users");
export const Video = icon("video");
export const X = icon("close");

// TODO(mzizi): Mzizi has not drawn these yet. Swap each one when it has.
export { default as Ban } from "lucide-react-native/icons/ban";
export { default as CloudDrizzle } from "lucide-react-native/icons/cloud-drizzle";
export { default as CloudFog } from "lucide-react-native/icons/cloud-fog";
export { default as CloudLightning } from "lucide-react-native/icons/cloud-lightning";
export { default as CloudMoon } from "lucide-react-native/icons/cloud-moon";
export { default as CloudRain } from "lucide-react-native/icons/cloud-rain";
export { default as CloudSnow } from "lucide-react-native/icons/cloud-snow";
export { default as Flag } from "lucide-react-native/icons/flag";
export { default as ImagePlus } from "lucide-react-native/icons/image-plus";
export { default as MicOff } from "lucide-react-native/icons/mic-off";
export { default as PhoneOff } from "lucide-react-native/icons/phone-off";
export { default as Reply } from "lucide-react-native/icons/reply";
export { default as Share } from "lucide-react-native/icons/share";
export { default as VideoOff } from "lucide-react-native/icons/video-off";
