"use client";

import { useClock } from "@/lib/hooks/use-clock";
import { useLight } from "@/lib/hooks/use-light";
import { isFireworksHour } from "@/lib/new-year";
import { Daylit } from "../daylit";
import { Embers, place, sceneParts, type Person } from "../scene";

/**
 * The backdrop: a family around a campfire above Victoria Falls, under the
 * Southern Cross once it is dark. The bow in the spray is real: the sun makes
 * one by day, and a full moon makes a faint one at night.
 * Decorative, so it is hidden from assistive tech.
 */

const { usePicture, Layer, People, Puffs, Strip } = sceneParts("new-year");

/** Everyone around the fire, back row first. */
const BACK_ROW = [
  { name: "person-1", box: [684, 709, 142, 121] },
  { name: "person-2", box: [1109, 706, 124, 122] },
  { name: "person-3", box: [766, 684, 112, 109] },
  { name: "person-4", box: [1043, 687, 116, 104] },
  { name: "person-5", box: [852, 697, 82, 80] },
  { name: "person-6", box: [994, 701, 80, 76] },
] satisfies Person[];
const FRONT_ROW = [
  { name: "person-7", box: [713, 757, 130, 117] },
  { name: "person-8", box: [810, 803, 88, 87] },
  { name: "person-9", box: [1023, 802, 92, 88] },
  { name: "person-10", box: [1087, 752, 124, 122] },
] satisfies Person[];

const COLOURS = ["gold", "lilac", "flame", "green"];
/**
 * Where each one bursts: the middle of the burst, and how wide. Most go up in
 * front of the falls, because the clock and the greeting fill the sky.
 */
const ROCKETS = [
  [660, 500, 400],
  [1290, 490, 380],
  [960, 560, 340],
  [330, 540, 400],
  [1110, 150, 420],
  [1240, 560, 420],
  [800, 480, 430],
  [1660, 330, 420],
  [560, 230, 340],
  [1080, 500, 460],
  [200, 470, 360],
  [1350, 230, 360],
];

/**
 * After dark, a burst every 12 seconds, or about one a second in the year's first hour.
 * A turn is one launch and the wait after it; theme.css has its steps.
 */
function Fireworks() {
  const picture = usePicture();
  const light = useLight();
  const party = useClock(isFireworksHour);
  // Midnight can be light near the poles, and the party still goes on.
  if (!party && (light === "day" || light === "dawn")) return null;
  const count = party ? ROCKETS.length : 2;
  const turn = party ? 14 : 24;
  return ROCKETS.slice(0, count).map(([x, y, width], i) => {
    const timing = {
      animationDuration: `${turn}s`,
      animationDelay: `${(-i * turn) / count}s`,
    };
    return (
      <span
        key={i}
        style={place(x - width / 2, y - width / 2, width, width)}
        data-testid="firework"
      >
        <span
          className="rocket"
          style={{ ...timing, backgroundImage: picture("spark") }}
        />
        <span
          className="burst"
          style={{
            ...timing,
            backgroundImage: picture(`burst-${COLOURS[i % COLOURS.length]}`),
          }}
        />
      </span>
    );
  });
}

export function FallsScene({ fireworks = true }: { fireworks?: boolean }) {
  return (
    <Daylit>
      <Falls fireworks={fireworks} />
    </Daylit>
  );
}

function Falls({ fireworks }: { fireworks: boolean }) {
  const picture = usePicture();
  const light = useLight();
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-(image:--sky)"
    >
      <div className="scene">
        <Layer name="sky" />
        {(light === "night" || light === "dusk") && (
          <Layer name="twinkle" box={[0, 0, 1896, 362]} motion="twinkle" />
        )}
        <span className="falling" style={place(0, 456, 1920, 290)}>
          <span style={{ backgroundImage: picture("falling") }} />
        </span>
        <Layer name="lip" box={[0, 424, 1920, 51]} />
        {(light === "night" || light === "day") && (
          <Layer name="moonbow" box={[430, 300, 1100, 560]} motion="moonbow" />
        )}
        <Layer name="fog" box={[0, 548, 1920, 330]} />
        {[90, 560, 1130, 1600].map((x, i) => (
          <Puffs
            key={x}
            name="mist"
            box={[x, 800, 300]}
            count={3}
            seconds={17 + i * 3}
            thick={0.75}
          />
        ))}
        {fireworks && <Fireworks />}
        <Layer name="ledge" box={[0, 656, 1920, 424]} />
        {light !== "day" && (
          <Layer name="glow" box={[610, 600, 700, 420]} motion="firelight" />
        )}
        <People row={BACK_ROW} />
        <Layer name="hearth" box={[910, 807, 101, 42]} />
        <span style={place(905, 686, 110, 150)}>
          <Strip
            name="flame"
            count={12}
            width={110}
            height={150}
            x={0}
            beat={1.1}
            offset={0}
          />
        </span>
        <Embers x={48.4} y={71} />
        <People row={FRONT_ROW} />
        <Layer name="grass" box={[0, 871, 1920, 125]} motion="grass" />
      </div>
      {/* Shade behind the clock and the countdown, so they read over fireworks */}
      <div className="scrim" />
      <div className="sky-scrim max-md:portrait:hidden" />
    </div>
  );
}
