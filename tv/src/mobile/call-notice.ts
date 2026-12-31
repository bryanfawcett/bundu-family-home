import { requireOptionalNativeModule } from "expo";

/** The call outside the app: on Android, a notification that stays. */

export interface CallNow {
  /** "Tino and Rudo", or that the others are still to come. */
  who: string;
  startedAt: number;
  micOn: boolean;
}

/** See modules/call-notice. */
const notice = requireOptionalNativeModule<{
  show(who: string, text: string, startedAt: number): void;
  hide(): void;
}>("CallNotice");

export async function showCall({ who, startedAt, micOn }: CallNow) {
  notice?.show(
    who,
    micOn ? "Tap to go back to the call" : "You are muted. Tap to go back",
    startedAt,
  );
}

export async function hideCall() {
  notice?.hide();
}
