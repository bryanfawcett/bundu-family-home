import type { Metadata } from "next";
import { ProfilePage } from "@/components/profile/profile-page";

export const metadata: Metadata = {
  title: "Your profile | Bundu Family",
  description: "See and change how you sign in to your family home.",
};

export default function Page() {
  return <ProfilePage />;
}
