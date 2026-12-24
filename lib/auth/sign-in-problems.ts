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
  // WorkOS sends "Create one" on its sign-in page here: it is the sign-up
  // address of this app's application there. It may open inside the phone app.
  invite_only: {
    title: "This family home is private",
    detail:
      "You can't join by yourself. Ask a parent in the family to add your email address, then sign in with it. In the phone or tablet app, close this page first.",
    action: "Sign in",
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
