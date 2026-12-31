import { useState } from "react";
import { Platform } from "react-native";
import { Button, Card, Input, Stepper, Words } from "../parts";
import { MONTHS } from "../words";
import { daysIn, type FamilyDay } from "./facts";
import type { WidgetSettings } from "./use-widgets";

const LONGEST_NAME = 24;

const HOW = Platform.select({
  ios: "Hold an empty part of your home screen, tap Edit, then Add Widget, and find Bundu Family.",
  default:
    "Hold an empty part of your home screen, tap Widgets, and find Bundu Family.",
});

const same = (a: FamilyDay, b: FamilyDay) =>
  a.name === b.name && a.month === b.month && a.day === b.day;

export function WidgetsPage({
  widgets: { day: saved, chooseDay },
}: {
  widgets: WidgetSettings;
}) {
  const [day, setDay] = useState(saved);
  const { name, month } = day;
  const setMonth = (next: number) =>
    setDay({ ...day, month: next, day: Math.min(day.day, daysIn(next)) });
  const ready = { ...day, name: name.trim() };
  const isSaved = same(ready, saved);
  return (
    <>
      <Card title="Put them on your home screen" description={HOW}>
        <Words>
          There are three: the family board, the weather, and a countdown.
          Anyone who sees your home screen can read the newest notice. On a lock
          screen it only says who wrote it.
        </Words>
      </Card>
      <Card
        title="Count down to"
        description="A birthday, a visit or a holiday. It comes round every year, and only this device knows it."
      >
        <Input
          accessibilityLabel="Name of the day"
          placeholder="Name of the day"
          maxLength={LONGEST_NAME}
          value={name}
          onChangeText={(next) => setDay({ ...day, name: next })}
        />
        <Stepper
          label="Month"
          text={MONTHS[month - 1]}
          less="a month earlier"
          more="a month later"
          onStep={(by) => setMonth(((month - 1 + by + 12) % 12) + 1)}
        />
        <Stepper
          label="Day"
          text={String(day.day)}
          less="a day earlier"
          more="a day later"
          onStep={(by) => {
            const days = daysIn(month);
            setDay({ ...day, day: ((day.day - 1 + by + days) % days) + 1 });
          }}
        />
        <Button
          disabled={!ready.name || isSaved}
          onPress={() => chooseDay(ready)}
        >
          {isSaved ? "Saved" : "Save this day"}
        </Button>
      </Card>
    </>
  );
}
