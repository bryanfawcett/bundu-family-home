import { useState } from "react";
import {
  MAX_ADDRESS_LENGTH,
  type AddressKind,
  type OwnAddresses,
} from "../../../lib/family/address-types";
import { Button, Card, Input, Problem, Words } from "./parts";
import { useChange, type Change } from "./use-family";

/** The website's Home and work (components/profile/addresses.tsx). */

/** What the row on Profile says about them. */
export const addressesValue = ({ home, work }: OwnAddresses) =>
  home ? (work ? "Both saved" : "Home saved") : work ? "Work saved" : "Not set";

type OnAddress = (kind: AddressKind, address: string | null) => void;

function AddressCard({
  kind,
  label,
  value,
  change,
  onAddress,
}: {
  kind: AddressKind;
  label: string;
  value: string;
  change: Change;
  onAddress: OnAddress;
}) {
  const { busy, problem, run } = useChange(change);
  const [typed, setTyped] = useState(value);
  const [done, setDone] = useState("");
  const address = typed.trim();
  const canSave = !busy && address !== "" && address !== value;

  const save = async () => {
    if (!canSave) return;
    setDone("");
    if (!(await run("PUT", "addresses", { kind, address }))) return;
    onAddress(kind, address);
    setDone("Saved");
  };
  const remove = async () => {
    setDone("");
    if (!(await run("DELETE", "addresses", { kind }))) return;
    onAddress(kind, null);
    setTyped("");
    setDone("The address is removed");
  };

  return (
    <Card title={label}>
      <Input
        accessibilityLabel={label}
        autoComplete="street-address"
        textContentType="fullStreetAddress"
        returnKeyType="done"
        maxLength={MAX_ADDRESS_LENGTH}
        editable={!busy}
        value={typed}
        onChangeText={(text) => {
          setTyped(text);
          setDone("");
        }}
        onSubmitEditing={() => void save()}
      />
      <Problem>{problem}</Problem>
      {done !== "" && (
        <Words muted accessibilityLiveRegion="polite">
          {done}
        </Words>
      )}
      {canSave && <Button onPress={() => void save()}>Save</Button>}
      {value !== "" && (
        <Button kind="outline" disabled={busy} onPress={() => void remove()}>
          Remove
        </Button>
      )}
    </Card>
  );
}

export function Addresses({
  own,
  ...rest
}: {
  own: OwnAddresses;
  change: Change;
  onAddress: OnAddress;
}) {
  return (
    <>
      <Words muted>Only you can see these. Your family can&apos;t.</Words>
      <AddressCard
        kind="home"
        label="Home address"
        value={own.home ?? ""}
        {...rest}
      />
      <AddressCard
        kind="work"
        label="Work address"
        value={own.work ?? ""}
        {...rest}
      />
    </>
  );
}
