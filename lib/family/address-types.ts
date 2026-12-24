export const ADDRESS_KINDS = ["home", "work"] as const;
export type AddressKind = (typeof ADDRESS_KINDS)[number];

/** As long as the servers API keeps. */
export const MAX_ADDRESS_LENGTH = 300;

/** GET /api/family/addresses: the person's own, and nobody else's. */
export interface OwnAddresses extends Record<AddressKind, string | null> {
  /** False for a child. */
  canSave: boolean;
}
