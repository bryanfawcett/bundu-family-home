import { SettingsCard } from "@/components/ui/settings-parts";
import { deletionDays } from "@/lib/family/deletion";
import type { FamilyRoomView } from "@/lib/family/messages";

/** For a parent: who else asked us to delete their account. */
export function Leaving({ room }: { room: FamilyRoomView }) {
  if (!room.leaving?.length) return null;
  return (
    <SettingsCard
      title="Asked to delete their account"
      description="If it was a mistake, they can stop it themselves under Settings, Privacy, Delete my account."
    >
      <ul className="space-y-3">
        {room.leaving.map(({ id, name, askedAt }) => {
          const { asked, doneBy } = deletionDays(askedAt);
          return (
            <li key={id}>
              {name} asked us on {asked}. We do it by {doneBy}.
            </li>
          );
        })}
      </ul>
    </SettingsCard>
  );
}
