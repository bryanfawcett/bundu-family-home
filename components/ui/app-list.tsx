import { ChevronRight } from "@/components/ui/icons";
import type { BUNDU_APPS } from "@/lib/bundu-apps";

/** The apps a person can move to, as rows. AppList of mzizi-registry 4.57.0. */
export function AppList({
  apps,
  currentApp,
}: {
  apps: typeof BUNDU_APPS;
  /** The app this is: marked, and not a link. */
  currentApp: string;
}) {
  return (
    <ul data-slot="app-list">
      {apps.map(({ id, name, href, tone, icon: AppIcon }) => {
        const here = id === currentApp;
        const inner = (
          <>
            <span
              aria-hidden="true"
              data-slot="app-list-icon"
              data-mineral={tone}
            >
              <AppIcon />
            </span>
            <span data-slot="profile-row-text">
              <span>{name}</span>
              {here && <span data-slot="profile-hint">You are here</span>}
            </span>
            {!here && <ChevronRight />}
          </>
        );
        return (
          <li key={id}>
            {here ? (
              <span aria-current="true" data-slot="profile-row">
                {inner}
              </span>
            ) : (
              <a href={href} data-slot="profile-row">
                {inner}
              </a>
            )}
          </li>
        );
      })}
    </ul>
  );
}
