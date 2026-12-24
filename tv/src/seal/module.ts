import { requireOptionalNativeModule } from "expo";
import type { NativeCall } from "./native";

/**
 * See modules/family-seal. Missing in a build without the library, which is
 * every build for the stores for now (scripts/build-seal.sh).
 */
export const FamilySeal = requireOptionalNativeModule<{
  call: NativeCall;
  /** A folder that no backup has a copy of. */
  folder(): string;
}>("FamilySeal");
