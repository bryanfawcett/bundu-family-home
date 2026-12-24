import { ProblemScreen } from "@/components/ui/problem-screen";
import { DISPLAY_PATH } from "@/lib/auth/paths";

export default function NotFound() {
  return (
    <ProblemScreen
      title="There is no page here"
      detail="It may have moved, or the address may be wrong."
      actions={[{ label: "Go to the display", href: DISPLAY_PATH }]}
    />
  );
}
