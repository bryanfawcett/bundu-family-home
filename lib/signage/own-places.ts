import { NoProfileError, readOwnPlaces } from "@/lib/family/campfire";
import { approximate, type SignageLocation } from "./location";

/** The home and work in someone's profile, for the weather and the light. */
export interface OwnPlaces {
  home: SignageLocation | null;
  work: SignageLocation | null;
}

const NONE: OwnPlaces = { home: null, work: null };

/**
 * Never logged and never kept on the server. Named "Home" and "Work" and not by
 * suburb, as a TV shows the name to everyone in the room.
 */
export async function ownPlaces(accessToken: string): Promise<OwnPlaces> {
  try {
    const { home, work } = await readOwnPlaces(accessToken);
    return {
      home: home && approximate({ ...pick(home), name: "Home" }),
      work: work && approximate({ ...pick(work), name: "Work" }),
    };
  } catch (error) {
    if (error instanceof NoProfileError) return NONE;
    throw error;
  }
}

const pick = ({ lat, lon }: { lat: number; lon: number }) => ({ lat, lon });
