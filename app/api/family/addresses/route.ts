import type { NextRequest } from "next/server";
import { readBody } from "@/lib/api/read-body";
import { reply } from "@/lib/api/reply";
import { withSignIn, type SignedIn } from "@/lib/auth/with-sign-in";
import {
  ADDRESS_KINDS,
  MAX_ADDRESS_LENGTH,
  type OwnAddresses,
} from "@/lib/family/address-types";
import { callApi, RefusedError } from "@/lib/family/campfire";
import { readText } from "@/lib/family/messages";
import { findAddress } from "@/lib/signage/find-places";
import type { RequestGeo } from "@/lib/signage/location";

/**
 * The person's own home and work address, the same in every Mukoko app. They
 * are kept by the servers API, which shows them to nobody else, and never
 * here: not in a log, a trace or a cache.
 */
const PATH = "identity/person/me/addresses";

const forAdult = (
  handler: (request: NextRequest, signedIn: SignedIn) => Promise<Response>,
) =>
  withSignIn(async (request, signedIn) => {
    try {
      return await handler(request, signedIn);
    } catch (error) {
      if (!(error instanceof RefusedError)) throw error;
      return reply({ error: "You can't save an address" }, 403);
    }
  });

/** GET /api/family/addresses */
export const GET = withSignIn(async (_request, { accessToken }) => {
  const { data } = await callApi<{
    data: Record<"home" | "work", { address: string } | null> & {
      can_save: boolean;
    };
  }>(accessToken, "GET", PATH);
  const own: OwnAddresses = {
    home: data.home?.address ?? null,
    work: data.work?.address ?? null,
    canSave: data.can_save,
  };
  return reply({ data: own });
});

/** PUT /api/family/addresses {kind, address} */
export const PUT = forAdult(async (request, { accessToken }) => {
  const body = await readBody(request);
  const kind = ADDRESS_KINDS.find((one) => one === body.kind);
  const address = readText(body.address, MAX_ADDRESS_LENGTH);
  if (!kind || !address) return reply({ error: "Type an address" }, 400);
  const { geo } = request as NextRequest & { geo?: RequestGeo };
  const point = await findAddress(address, geo);
  await callApi(accessToken, "PUT", `${PATH}/${kind}`, {
    address,
    ...(point && { latitude: point.lat, longitude: point.lon }),
  });
  return reply({ data: {} });
});

/** DELETE /api/family/addresses {kind} */
export const DELETE = forAdult(async (request, { accessToken }) => {
  const body = await readBody(request);
  const kind = ADDRESS_KINDS.find((one) => one === body.kind);
  if (!kind) return reply({ error: "Say which address" }, 400);
  await callApi(accessToken, "DELETE", `${PATH}/${kind}`);
  return reply({ data: {} });
});
