import { useSignageStore } from "@/lib/stores/signage-store";

/** The list beside settings and the profile, open or closed on this device. */
export function useSidebar() {
  const open = useSignageStore((s) => s.sidebarOpen);
  const onToggle = useSignageStore((s) => s.toggleSidebar);
  return { open, onToggle };
}
