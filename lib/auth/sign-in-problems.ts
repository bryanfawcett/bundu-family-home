/** What the sign-in screen says when signing in on WorkOS's page went wrong. */
export const PROBLEMS = {
  expired: {
    title: "That sign-in took too long",
    detail: "Start again, and finish it in this browser.",
    action: "Sign in",
  },
  denied: {
    title: "Sign-in was cancelled",
    detail: "Sign in when you are ready.",
    action: "Sign in",
  },
  no_family: {
    title: "That account isn't in a family here",
    detail:
      "Ask the person who set up your family to add you, or sign in with another account.",
    action: "Use another account",
  },
  unavailable: {
    title: "Sign-in isn't available right now",
    detail: "Check that you are online, then try again.",
    action: "Try again",
  },
};

export type SignInProblem = keyof typeof PROBLEMS;

export function isSignInProblem(value: unknown): value is SignInProblem {
  return typeof value === "string" && Object.hasOwn(PROBLEMS, value);
}
