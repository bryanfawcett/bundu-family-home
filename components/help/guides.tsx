"use client";

import { helpSections } from "@/lib/data/content";
import { BookOpen } from "@/components/ui/icons";
import {
  SettingsCard,
  SettingsLinkRow,
  SettingsRows,
} from "@/components/ui/settings-parts";

/** On its own because a page made on the server can't hand a row its icon. */
export function Guides() {
  return (
    <SettingsCard>
      <SettingsRows>
        {helpSections.map(({ name, description, href }) => (
          <SettingsLinkRow
            key={href}
            icon={BookOpen}
            label={name}
            value={description}
            href={href}
          />
        ))}
      </SettingsRows>
    </SettingsCard>
  );
}
