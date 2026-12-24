import { redirect } from "next/navigation";
import { DISPLAY_PATH } from "@/lib/auth/paths";

/** The display is the home page. */
export default function HomePage() {
  redirect(DISPLAY_PATH);
}
