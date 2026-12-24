import { useEffect, useState } from "react";

/** The time, updated as each minute turns. */
export function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setTimeout(
      () => setNow(new Date()),
      60_000 - (now.getTime() % 60_000),
    );
    return () => clearTimeout(timer);
  }, [now]);
  return now;
}
