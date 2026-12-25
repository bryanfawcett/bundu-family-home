"use client";

import { useState } from "react";
import { BUTTON, INPUT, SettingsCard } from "@/components/ui/settings-parts";
import { SIGNAGE_CONFIG } from "@/lib/config/constants";
import { useSaveShares, useShares } from "@/lib/family/use-shares";
import { useSignageStocks } from "@/lib/hooks/use-signage-data";
import type { FoundShare } from "@/lib/signage/shares";
import { cn } from "@/lib/utils";

async function findShares(words: string): Promise<FoundShare[]> {
  const res = await fetch(
    `/api/signage/stocks/search?q=${encodeURIComponent(words)}`,
  );
  if (!res.ok) throw new Error(`Shares: ${res.status}`);
  return (await res.json()).found;
}

function Share({
  name,
  note,
  action,
  isOff,
  onPress,
}: {
  name: string;
  note: string;
  action: "Add" | "Added" | "Remove";
  isOff?: boolean;
  onPress: () => void;
}) {
  return (
    <li className="flex items-center justify-between gap-3">
      <span className="min-w-0 [overflow-wrap:anywhere]">
        <span className="block font-medium">{name}</span>
        <span className="block text-muted-foreground">{note}</span>
      </span>
      <button
        type="button"
        aria-label={`${action} ${name}, ${note}`}
        disabled={isOff}
        onClick={onPress}
        className={`${BUTTON.outline} shrink-0`}
      >
        {action}
      </button>
    </li>
  );
}

/** Where a parent chooses the shares that the whole family sees. */
export function ChooseShares() {
  const { data: shares, isError, refetch } = useShares();
  const { data: prices } = useSignageStocks();
  const save = useSaveShares();
  const [words, setWords] = useState("");
  const [found, setFound] = useState<FoundShare[]>([]);
  const [status, setStatus] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  if (isError) {
    return (
      <SettingsCard title="Your family's shares">
        <p role="alert">Can&apos;t load your family&apos;s shares.</p>
        <button
          type="button"
          className={BUTTON.outline}
          onClick={() => void refetch()}
        >
          Try again
        </button>
      </SettingsCard>
    );
  }
  if (!shares) return <p role="status">Loading...</p>;
  if (!shares.canChange) return <p>Only a parent can choose the shares.</p>;

  const { symbols, isUsual } = shares;
  const isFull = symbols.length >= SIGNAGE_CONFIG.MAX_STOCK_SYMBOLS;
  const names = new Map(
    prices?.stocks.map(({ symbol, name }) => [symbol, name]),
  );

  const change = async (next: string[] | null, done: string) => {
    // Each change is made to the list as it was last read.
    if (isBusy) return;
    setIsBusy(true);
    try {
      await save(next);
      setStatus(done);
    } catch (error) {
      setStatus((error as Error).message);
    } finally {
      setIsBusy(false);
    }
  };

  const search = async () => {
    if (!words.trim()) return;
    setFound([]);
    setStatus("Looking...");
    try {
      const matches = await findShares(words);
      setFound(matches);
      setStatus(
        matches.length > 0
          ? ""
          : "No share found with that name. Not every stock exchange is covered.",
      );
    } catch {
      setStatus("Couldn't look that up. Try again.");
    }
  };

  return (
    <>
      <SettingsCard
        title="Add a share"
        description="Everyone in your family sees the shares you choose, on every screen."
      >
        <form
          className="space-y-2"
          onSubmit={(event) => {
            event.preventDefault();
            void search();
          }}
        >
          <label htmlFor="share-name" className="block font-medium">
            Type a company&apos;s name
          </label>
          <div className="flex gap-3">
            <input
              id="share-name"
              type="search"
              value={words}
              onChange={(event) => setWords(event.target.value)}
              className={cn(INPUT, "flex-1")}
            />
            <button type="submit" className={BUTTON.primary}>
              Find
            </button>
          </div>
        </form>
        <div role="status" className="empty:hidden">
          {status}
        </div>
        {isFull && (
          <p>
            {SIGNAGE_CONFIG.MAX_STOCK_SYMBOLS} shares is the most. Remove one to
            add another.
          </p>
        )}
        {found.length > 0 && (
          <ul className="space-y-3.5">
            {found.map(({ symbol, name, exchange }) => {
              const isAdded = symbols.includes(symbol);
              return (
                <Share
                  key={symbol}
                  name={name}
                  note={[symbol, exchange].filter(Boolean).join(", ")}
                  action={isAdded ? "Added" : "Add"}
                  isOff={isAdded || isFull}
                  onPress={() =>
                    void change([...symbols, symbol], `Added: ${name}`)
                  }
                />
              );
            })}
          </ul>
        )}
      </SettingsCard>
      <SettingsCard title="Your family's shares">
        {symbols.length === 0 && <p>Your family follows no shares.</p>}
        <ul className="space-y-3.5">
          {symbols.map((symbol) => {
            const name = names.get(symbol) ?? symbol;
            return (
              <Share
                key={symbol}
                name={name}
                note={symbol}
                action="Remove"
                onPress={() =>
                  void change(
                    symbols.filter((one) => one !== symbol),
                    `Removed: ${name}`,
                  )
                }
              />
            );
          })}
        </ul>
        {!isUsual && (
          <button
            type="button"
            className={BUTTON.outline}
            onClick={() => void change(null, "Back to the usual shares.")}
          >
            Go back to the usual shares
          </button>
        )}
      </SettingsCard>
    </>
  );
}
