// On its own, because the TV and phone apps don't have the website's packages.

/** Who is signed in here, and how far their family has got. */
export interface FamilyStatus {
  /** Null while WorkOS can't be reached, and when the account has none. */
  name: string | null;
  email: string | null;
  familyName: string | null;
  /** What the sign-in says: a Guardian in WorkOS is a parent here. */
  isParent: boolean;
  /** What the family calls everyone who is in, and who is waiting to be. */
  here: string[];
  waiting: string[];
  /** When they asked us to delete their account. Null when they didn't. */
  askedToDelete: string | null;
}
