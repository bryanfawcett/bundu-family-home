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
export const Ban = icon("ban");
export const Bell = icon("bell");
export const BookOpen = icon("book-open");
export const Check = icon("check");
export const CheckCircle = icon("check-circle");
export const ChevronLeft = icon("chevron-left");
export const ChevronRight = icon("chevron-right");
export const Cloud = icon("cloud");
export const CloudDrizzle = icon("cloud-drizzle");
export const CloudFog = icon("cloud-fog");
export const CloudLightning = icon("cloud-lightning");
export const CloudMoon = icon("cloud-moon");
export const CloudRain = icon("cloud-rain");
export const CloudSnow = icon("cloud-snow");
export const CloudSun = icon("cloud-sun");
export const Download = icon("download");
export const Flag = icon("flag");
export const Flame = icon("flame");
export const House = icon("home");
export const ImagePlus = icon("image-plus");
export const Info = icon("info");
export const Key = icon("key");
export const LogOut = icon("log-out");
export const Mail = icon("mail");
export const MessageCircle = icon("message-circle");
export const Mic = icon("mic");
export const LayoutGrid = icon("grid");
export const Minus = icon("minus");
export const MicOff = icon("mic-off");
export const Monitor = icon("monitor");
export const Moon = icon("moon");
export const Palette = icon("palette");
export const PanelLeft = icon("panel-left");
export const Phone = icon("phone");
export const PhoneOff = icon("phone-off");
export const Reply = icon("reply");
export const Search = icon("search");
export const Plus = icon("plus");
export const Send = icon("send");
export const Settings = icon("settings");
export const Share = icon("share-up");
export const ShieldCheck = icon("shield-check");
export const Star = icon("star");
export const Sun = icon("sun");
export const Trash = icon("trash");
export const TrendingUp = icon("trending-up");
export const User = icon("user");
export const Users = icon("users");
export const UserX = icon("user-x");
export const Video = icon("video");
export const VideoOff = icon("video-off");
export const X = icon("close");
