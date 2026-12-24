"use client";

import { useLight } from "@/lib/hooks/use-light";
import { Daylit } from "../daylit";
import { Embers, place, sceneParts, type Person } from "../scene";

/**
 * The backdrop: a village in deep snow, with the family round a fire by the
 * tree. The northern lights come out at night. Decorative, so it is hidden from
 * assistive tech.
 */

const { usePicture, Layer, People, Puffs, Strip } =
  sceneParts("northern-christmas");

/** Everyone around the fire, back row first. */
const BACK_ROW = [
  { name: "person-1", box: [375, 777, 147, 131] },
  { name: "person-2", box: [776, 780, 127, 125] },
  { name: "person-3", box: [456, 754, 116, 114] },
  { name: "person-4", box: [711, 751, 120, 116] },
  { name: "person-5", box: [539, 766, 84, 86] },
  { name: "person-6", box: [663, 768, 83, 84] },
] satisfies Person[];
const FRONT_ROW = [
  { name: "person-7", box: [445, 853, 116, 111] },
  { name: "person-8", box: [716, 868, 100, 97] },
] satisfies Person[];

/** The top of each chimney, and how wide its smoke is. */
const CHIMNEYS = [
  [1229, 652, 70],
  [1610, 579, 120],
  [1852, 605, 95],
];

/** Snow at three distances. Each is a tile that falls by its own height. */
const SNOW = [
  { name: "snow-far", seconds: 46 },
  { name: "snow-mid", seconds: 27 },
  { name: "snow-near", seconds: 15 },
];

/** Steam from the chimney, left behind by the train as it goes. */
const STEAM = Array.from({ length: 8 }, (_, i) => ({
  animationDelay: `${-i * 0.7}s`,
}));

/** Where shooting stars start, in percent, and how long until the next. */
const SHOOTING_STARS = [
  { left: "46%", top: "7%", animationDuration: "23s", animationDelay: "-17s" },
  { left: "74%", top: "4%", animationDuration: "37s", animationDelay: "-14s" },
];

export function SnowScene() {
  return (
    <Daylit>
      <Snow />
    </Daylit>
  );
}

function Snow() {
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
          <Layer name="twinkle" box={[39, 0, 1871, 376]} motion="twinkle" />
        )}
        {light === "night" && (
          <>
            <Layer
              name="aurora-b"
              box={[60, -20, 1920, 600]}
              motion="aurora-b"
            />
            <Layer
              name="aurora-a"
              box={[0, -60, 1920, 600]}
              motion="aurora-a"
            />
          </>
        )}
        {light === "night" &&
          SHOOTING_STARS.map((style) => (
            <span key={style.left} className="shooting-star" style={style} />
          ))}
        {/* Father Christmas goes over every 70 seconds */}
        <span className="sleigh" style={place(0, 230, 340, 85)}>
          <Strip
            name="sleigh"
            count={2}
            width={340}
            height={85}
            x={0}
            beat={0.9}
            offset={0}
          />
        </span>
        <Layer name="land" box={[0, 330, 1920, 530]} />
        {/* The Christmas train runs along the far shore, behind the village */}
        <span className="train" style={place(0, 585, 456, 84)}>
          <span
            className="inset-0"
            style={{ backgroundImage: picture("train") }}
          />
          {STEAM.map((style) => (
            <span key={style.animationDelay} className="steam" style={style} />
          ))}
        </span>
        <Layer name="village" box={[0, 410, 1920, 670]} />
        {light !== "day" && (
          <Layer
            name="windows"
            box={[1131, 637, 789, 199]}
            motion="firelight"
            style={{ animationDuration: "7s" }}
          />
        )}
        {CHIMNEYS.map(([x, y, width], i) => (
          <Puffs
            key={x}
            name="smoke"
            box={[x - width / 2, y + width * 0.4, width]}
            count={4}
            seconds={15 + i * 2}
            thick={0.8}
          />
        ))}
        <Layer name="tree" box={[803, 382, 414, 584]} />
        <Layer name="lights-a" box={[858, 429, 287, 467]} motion="lights" />
        <Layer
          name="lights-b"
          box={[867, 439, 285, 457]}
          motion="lights"
          style={{ animationDelay: "-2.4s" }}
        />
        <Layer name="star" box={[890, 250, 240, 240]} motion="tree-star" />
        <Layer name="snowman" box={[1250, 700, 184, 240]} />
        {light !== "day" && (
          <Layer name="glow" box={[290, 679, 700, 420]} motion="firelight" />
        )}
        <People row={BACK_ROW} />
        <Layer name="hearth" box={[562, 885, 156, 48]} />
        <span style={place(582, 759, 116, 158)}>
          <Strip
            name="flame"
            count={12}
            width={116}
            height={158}
            x={0}
            beat={1.1}
            offset={0}
          />
        </span>
        <Embers x={31.7} y={77} />
        <People row={FRONT_ROW} />
        <Layer name="front" box={[0, 527, 1920, 553]} />
        {SNOW.map(({ name, seconds }, i) => (
          <span
            key={name}
            className="wind"
            style={{ animationDelay: `${-i * 4}s` }}
          >
            <span
              className="snowfall"
              style={{
                backgroundImage: picture(name),
                animationDuration: `${seconds}s`,
              }}
            />
          </span>
        ))}
      </div>
      {/* Shade behind the clock and the date, so they read over the snow */}
      <div className="scrim" />
    </div>
  );
}
