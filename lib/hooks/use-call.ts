import { useEffect, useState, useSyncExternalStore } from "react";
import { browser } from "@/lib/calls/browser";
import { CallClient, EMPTY_CALL, type Joining } from "@/lib/calls/client";

const noSubscription = () => () => {};
const emptyCall = () => EMPTY_CALL;

/** Joins the family call for as long as `joining` is set. */
export function useCall(joining: Joining | null) {
  const [client, setClient] = useState<CallClient | null>(null);

  useEffect(() => {
    if (!joining) return;
    const next = new CallClient(joining, browser);
    // The connection can only be opened in the browser, after rendering.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- see above
    setClient(next);
    return () => {
      next.leave();
      setClient(null);
    };
  }, [joining]);

  const call = useSyncExternalStore(
    client?.subscribe ?? noSubscription,
    client?.getSnapshot ?? emptyCall,
    emptyCall,
  );
  return { call, client };
}
