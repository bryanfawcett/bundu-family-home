"use client";

import { AddressForm } from "@/components/ui/mzizi-address-form";
import { useAddresses, useSaveAddress } from "@/lib/family/use-addresses";

const FORMS = [
  { kind: "home", label: "Home address" },
  { kind: "work", label: "Work address" },
] as const;

export function Addresses() {
  const { data, isPending, isError, refetch } = useAddresses();
  const save = useSaveAddress();
  if (data && !data.canSave) {
    return <p>Only adults can save an address.</p>;
  }
  return FORMS.map(({ kind, label }) => (
    <div key={kind} className="rounded-[14px] border border-border bg-card">
      <AddressForm
        label={label}
        value={data?.[kind] ?? ""}
        loading={isPending}
        failed={isError}
        onRetry={() => void refetch()}
        onSave={(address) => save(kind, address)}
        onRemove={() => save(kind, null)}
      />
    </div>
  ));
}
