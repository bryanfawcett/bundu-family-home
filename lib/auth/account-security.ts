import { AuthUnavailableError } from "./workos";

/**
 * What one person can see and change about their own sign-in, through WorkOS's
 * Widgets API. It takes the person's own access token and acts only on that
 * person, so this app holds no key that could reach anyone else's account.
 *
 * WorkOS asks for proof before a change: a code sent to the person's email,
 * traded for a short-lived elevated token.
 */

const ENDPOINT = "https://api.workos.com/client/graphql";
const TIMEOUT_MS = 10_000;

export interface AccountSecurity {
  /** Empty until someone adds a name to the account. */
  name: string;
  email: string;
  twoFactor: { on: boolean; available: boolean };
  passkeys: { id: string; createdAt: string; lastUsedAt: string | null }[];
}

export type Refusal =
  | "confirm"
  | "wrong-code"
  | "old-code"
  | "too-many-tries"
  | "too-many-emails"
  | "already-done";

export type Change<T = object> =
  | ({ ok: true } & T)
  | { ok: false; reason: Refusal };

const REFUSALS: Record<string, Refusal> = {
  ElevatedAccessTokenExpired: "confirm",
  ElevatedAccessTokenInvalid: "confirm",
  VerificationCodeIncorrect: "wrong-code",
  TotpVerificationFailed: "wrong-code",
  VerificationCodeExpired: "old-code",
  VerificationCodePreviouslyUsed: "old-code",
  VerificationTooManyAttempts: "too-many-tries",
  DailyEmailQuotaExceeded: "too-many-emails",
  TotpAlreadyEnrolled: "already-done",
  NoMfaFactorsEnrolled: "already-done",
  PasskeyNotFound: "already-done",
};

async function graphql<T>(
  accessToken: string,
  query: string,
  variables?: object,
): Promise<T> {
  let body: { data?: T | null; errors?: { extensions?: { code?: string } }[] };
  try {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query, variables }),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    body = await response.json();
  } catch (error) {
    throw new AuthUnavailableError("WorkOS is unreachable", { cause: error });
  }
  if (body.errors?.length || !body.data) {
    const code = body.errors?.[0]?.extensions?.code ?? "no data";
    throw new AuthUnavailableError(`WorkOS refused the request: ${code}`);
  }
  return body.data;
}

type Result = { __typename: string };

/** Runs one change and sorts its answer into done or a reason why not. */
async function change<T extends Result>(
  accessToken: string,
  query: string,
  done: T["__typename"],
  input?: object,
): Promise<Change<{ result: T }>> {
  const data = await graphql<{ result: Result }>(
    accessToken,
    query,
    input && { input },
  );
  const { result } = data;
  if (result.__typename === done) return { ok: true, result: result as T };
  const reason = REFUSALS[result.__typename];
  if (!reason) {
    throw new AuthUnavailableError(`WorkOS answered ${result.__typename}`);
  }
  return { ok: false, reason };
}

interface PersonName {
  firstName: string | null;
  lastName: string | null;
}

const fullName = ({ firstName, lastName }: PersonName) =>
  [firstName, lastName].filter(Boolean).join(" ");

/** Who is signed in, and the name WorkOS has for their family. */
export async function readAccount(accessToken: string): Promise<{
  name: string | null;
  email: string;
  familyName: string | null;
}> {
  const { me, organizations } = await graphql<{
    me: PersonName & { email: string };
    organizations: { name: string; isCurrent: boolean }[];
  }>(
    accessToken,
    `
      query Account {
        me {
          email
          firstName
          lastName
        }
        organizations {
          name
          isCurrent
        }
      }
    `,
  );
  return {
    name: fullName(me) || null,
    email: me.email,
    familyName: organizations.find(({ isCurrent }) => isCurrent)?.name ?? null,
  };
}

export async function readSecurity(
  accessToken: string,
): Promise<AccountSecurity> {
  const { me, passkeys, authenticationSettings } = await graphql<{
    me: PersonName & { email: string; mfaEnabled: boolean };
    passkeys: {
      id: string;
      createdAt: string;
      lastVerifiedAt: string | null;
    }[];
    authenticationSettings: { mfaEnabled: boolean };
  }>(
    accessToken,
    `
      query Security {
        me {
          email
          firstName
          lastName
          mfaEnabled
        }
        passkeys {
          id
          createdAt
          lastVerifiedAt
        }
        authenticationSettings {
          mfaEnabled
        }
      }
    `,
  );
  return {
    name: fullName(me),
    email: me.email,
    twoFactor: {
      on: me.mfaEnabled,
      available: authenticationSettings.mfaEnabled,
    },
    passkeys: passkeys.map(({ id, createdAt, lastVerifiedAt }) => ({
      id,
      createdAt,
      lastUsedAt: lastVerifiedAt,
    })),
  };
}

export async function sendEmailCode(
  accessToken: string,
): Promise<Change<{ challengeId: string }>> {
  const sent = await change<Result & { authenticationChallengeId: string }>(
    accessToken,
    `mutation {
      result: sendVerificationCode {
        __typename
        ... on VerificationCodeSent { authenticationChallengeId }
      }
    }`,
    "VerificationCodeSent",
  );
  return sent.ok
    ? { ok: true, challengeId: sent.result.authenticationChallengeId }
    : sent;
}

export async function checkEmailCode(
  accessToken: string,
  challengeId: string,
  code: string,
): Promise<Change<{ elevatedToken: string; expiresAt: string }>> {
  const checked = await change<
    Result & { elevatedAccessToken: string; expiresAt: string }
  >(
    accessToken,
    `mutation ($input: VerifyCurrentEmailInput!) {
      result: verifyCurrentEmail(input: $input) {
        __typename
        ... on CurrentEmailVerified { elevatedAccessToken expiresAt }
      }
    }`,
    "CurrentEmailVerified",
    { authenticationChallengeId: challengeId, code },
  );
  return checked.ok
    ? {
        ok: true,
        elevatedToken: checked.result.elevatedAccessToken,
        expiresAt: checked.result.expiresAt,
      }
    : checked;
}

export async function startTwoFactor(
  accessToken: string,
  elevatedAccessToken: string,
): Promise<Change<{ challengeId: string; secret: string; uri: string }>> {
  const started = await change<
    Result & { authenticationChallengeId: string; secret: string; uri: string }
  >(
    accessToken,
    `mutation ($input: EnrollTotpInput!) {
      result: enrollTotp(input: $input) {
        __typename
        ... on TotpFactor { authenticationChallengeId secret uri }
      }
    }`,
    "TotpFactor",
    { elevatedAccessToken },
  );
  if (!started.ok) return started;
  const { authenticationChallengeId, secret, uri } = started.result;
  return { ok: true, challengeId: authenticationChallengeId, secret, uri };
}

export async function finishTwoFactor(
  accessToken: string,
  elevatedAccessToken: string,
  challengeId: string,
  code: string,
): Promise<Change> {
  const finished = await change(
    accessToken,
    `mutation ($input: VerifyTotpInput!) {
      result: verifyTotp(input: $input) { __typename }
    }`,
    "TotpVerified",
    { elevatedAccessToken, authenticationChallengeId: challengeId, code },
  );
  return finished.ok ? { ok: true } : finished;
}

export async function stopTwoFactor(
  accessToken: string,
  elevatedAccessToken: string,
): Promise<Change> {
  const stopped = await change(
    accessToken,
    `mutation ($input: RemoveMfaFactorInput!) {
      result: removeMfaFactor(input: $input) { __typename }
    }`,
    "MfaFactorRemoved",
    { elevatedAccessToken },
  );
  return stopped.ok ? { ok: true } : stopped;
}

export async function removePasskey(
  accessToken: string,
  elevatedAccessToken: string,
  passkeyId: string,
): Promise<Change> {
  const removed = await change(
    accessToken,
    `mutation ($input: DeletePasskeyInput!) {
      result: deletePasskey(input: $input) { __typename }
    }`,
    "PasskeyDeleted",
    { elevatedAccessToken, passkeyId },
  );
  return removed.ok ? { ok: true } : removed;
}
