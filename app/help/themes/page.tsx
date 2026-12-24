import type { Metadata } from "next";
import type { ReactNode } from "react";
import { LIMITS, MOVEMENTS } from "@/lib/family-themes/theme";

export const metadata: Metadata = {
  title: "Make a theme | Bundu Family Home",
  description: "Turn your own pictures into a moving scene for the family TV.",
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="text-2xl">{title}</h2>
      {children}
    </section>
  );
}

function Code({ children }: { children: string }) {
  return (
    <pre
      // Wide lines scroll, and a keyboard can reach them.
      tabIndex={0}
      className="overflow-x-auto rounded-2xl bg-stone-900 p-5 font-mono text-base leading-relaxed text-stone-50"
    >
      <code>{children}</code>
    </pre>
  );
}

/** What each word in theme.json does. */
function Words({ words }: { words: [word: string, meaning: ReactNode][] }) {
  return (
    <dl className="space-y-3">
      {words.map(([word, meaning]) => (
        <div key={word}>
          <dt className="font-mono text-base font-semibold">{word}</dt>
          <dd>{meaning}</dd>
        </div>
      ))}
    </dl>
  );
}

const STEPS = "list-decimal space-y-3 pl-6";
const LIST = "list-disc space-y-3 pl-6";
const LINK = "font-semibold text-tanzanite underline";

const SMALLEST = `{
  "name": "Rainy day",
  "colours": {
    "night": "#0b1d2a",
    "sky": ["#0b1d2a", "#31556b"],
    "text": "#d5e6f0",
    "highlight": "#ffd740"
  },
  "layers": [
    { "picture": "hills.webp" },
    {
      "picture": "tree.png",
      "at": [1400, 420],
      "size": [380, 460],
      "move": "sway"
    }
  ]
}`;

const DAY_AND_NIGHT = `"layers": [
  { "picture": "blue-sky.webp", "when": ["dawn", "day"] },
  { "picture": "stars.webp", "when": ["dusk", "night"] },
  { "picture": "hills.webp" }
]`;

const COUNTDOWN = `"countdown": {
  "date": "08-14",
  "to": "Gogo's birthday",
  "greeting": "Happy birthday, Gogo!"
}`;

const OWN_MOVEMENT = `"movements": {
  "hop-along": {
    "seconds": 12,
    "steps": [
      { "at": 0, "x": 0 },
      { "at": 25, "x": 200, "y": -60 },
      { "at": 50, "x": 400, "turn": 10 },
      { "at": 75, "x": 600, "y": -60 },
      { "at": 100, "x": 800 }
    ]
  }
}`;

const MOVEMENT_WORDS: Record<keyof typeof MOVEMENTS, string> = {
  sway: "Leans gently from its foot. For trees and grass.",
  swing: "Swings from its top. For lanterns and decorations.",
  bob: "Floats up and down. For boats and balloons.",
  bounce: "Small, quick hops. For people and animals.",
  breathe: "Grows and shrinks a little. For the moon or a glow.",
  spin: "Turns all the way round, slowly. For the sun or a wheel.",
  twinkle: "Fades in and out. For stars and lights.",
  flicker: "Glows unevenly. For firelight and candles.",
  drift: "Slides slowly from side to side. For clouds and mist.",
  cross: "Travels across the whole screen. For birds and planes.",
  fall: "Drops and turns. For petals, leaves, rain and snow.",
  rise: "Floats up and fades. For fireflies, bubbles and sparks.",
};

export default function ThemesGuide() {
  return (
    <main
      id="main-content"
      className="mx-auto min-h-screen max-w-2xl space-y-10 px-6 py-12 text-lg leading-relaxed"
    >
      <header className="space-y-4">
        <h1 className="text-4xl leading-tight">Make a theme</h1>
        <p>
          A theme is a painting that moves, behind the clock and the weather.
          You make one from your own pictures: a birthday, a season, a place you
          miss. You need a computer, a few pictures and no programming.
        </p>
        <p>
          Start from one that works.{" "}
          <a href="/help/sample-theme.zip" download className={LINK}>
            Download the sample theme
          </a>
          , a dusk with elephants and fireflies, and change it bit by bit.
        </p>
      </header>

      <Section title="The short way">
        <ol className={STEPS}>
          <li>Unzip the sample theme. You get a folder.</li>
          <li>
            Swap a picture for one of yours, and keep the same file name. Then
            open <strong>theme.json</strong> in a text editor and change the
            name.
          </li>
          <li>
            Zip the folder. On a Mac, right-click it and choose Compress. On
            Windows, right-click it and choose Compress to, then ZIP file.
          </li>
          <li>
            On your phone or computer, open{" "}
            <a href="/themes" className={LINK}>
              home.bundu.family/themes
            </a>{" "}
            and press <strong>Choose a zip</strong>. If something is wrong, it
            tells you what to fix, and nothing is saved.
          </li>
          <li>
            On the TV, open settings and pick your theme under Theme. Uploading
            again with the same name updates it on every screen.
          </li>
        </ol>
      </Section>

      <Section title="What goes in the zip">
        <ul className={LIST}>
          <li>
            <strong>theme.json</strong>, a text file that says where each
            picture goes and how it moves.
          </li>
          <li>
            <strong>Your pictures</strong>, as PNG, WebP or JPEG. Use PNG or
            WebP for anything with a see-through background. SVG doesn&apos;t
            work, because it can hold code.
          </li>
        </ul>
        <p>This is a whole theme.json, with a still picture and a tree:</p>
        <Code>{SMALLEST}</Code>
        <p>
          Every word needs straight quotes, and a comma goes between entries but
          not after the last one.
        </p>
      </Section>

      <Section title="Colours">
        <Words
          words={[
            [
              "night",
              "The shade behind the clock and the weather. It has to be dark, because the clock is white.",
            ],
            [
              "sky",
              "One to six colours, from the top down. They show until your pictures arrive.",
            ],
            ["text", "Small words on the weather panel. A pale colour."],
            ["highlight", "The countdown and other special words."],
          ]}
        />
        <p>
          If words would be hard to read from the sofa, the upload page asks for
          a darker or lighter colour.
        </p>
      </Section>

      <Section title="Layers">
        <p>
          Imagine sheets of glass, one behind the other. The first layer is at
          the back and the last is at the front. Everything is measured on a
          painting 1920 wide and 1080 high, starting from the top left corner.
          On a taller or wider screen the edges are cut off, so keep important
          things near the middle. The clock sits at the top left, the family
          campfire over the top of the middle, and the weather at the right. The
          lower third of the middle stays clear.
        </p>
        <Words
          words={[
            ["picture", "The file name, exactly as it is in the zip."],
            [
              "at",
              "Where its top left corner goes: across, then down. Without it, [0, 0].",
            ],
            [
              "size",
              "How wide and how high to draw it. Without it, the whole painting.",
            ],
            ["move", "The name of a movement, from the list below."],
            [
              "seconds",
              "How long the movement takes, if you want it slower or faster.",
            ],
            [
              "offset",
              "Starts this many seconds into the movement. Give two trees different numbers and they won't sway together.",
            ],
            [
              "copies, spread",
              "Scatters many of the same picture over an area. For example, 30 copies spread over [1800, 300] makes a field of fireflies.",
            ],
            [
              "drawings, beat",
              "For a picture that is a row of drawings, like a flip book. Say how many drawings, and how many seconds they take together. The size is for one drawing. The sample's elephants walk this way.",
            ],
            [
              "when",
              'Shows the layer only at some times of the day: dawn, day, dusk or night. For example, ["dusk", "night"] for stars. Without it, the layer always shows.',
            ],
          ]}
        />
      </Section>

      <Section title="Day and night">
        <p>
          A theme can follow the sun where the screen is. Give it a sky for each
          time of day, each with its own <strong>when</strong>, and the screen
          fades from one to the next at sunrise and sunset:
        </p>
        <Code>{DAY_AND_NIGHT}</Code>
        <p>
          Dawn and dusk last about an hour. Make sure every time of day has a
          sky, or only the colours from <strong>sky</strong> will show.
        </p>
      </Section>

      <Section title="Ready-made movements">
        <Words words={Object.entries(MOVEMENT_WORDS)} />
      </Section>

      <Section title="Your own movements">
        <p>
          Describe the steps, and the screen fills in what happens between them.
          Then use the name in a layer.
        </p>
        <Code>{OWN_MOVEMENT}</Code>
        <Words
          words={[
            ["at", "How far through the movement, from 0 to 100."],
            ["x, y", "How far across and down from where the layer sits."],
            ["turn, lean", "Degrees."],
            ["scale", "1 is its own size, 2 is double."],
            ["show", "0 is invisible, 1 is solid."],
          ]}
        />
        <p>
          Beside the steps you can add <strong>&quot;back&quot;: true</strong>{" "}
          to play it forwards then backwards,{" "}
          <strong>&quot;steady&quot;: true</strong> to keep one speed, and{" "}
          <strong>&quot;pivot&quot;</strong> with top, middle or bottom for the
          point it turns around.
        </p>
      </Section>

      <Section title="A countdown">
        <p>
          This puts &quot;3 sleeps to Gogo&apos;s birthday&quot; under the date,
          and the greeting on the day. The date is the month, then the day. It
          comes round every year.
        </p>
        <Code>{COUNTDOWN}</Code>
      </Section>

      <Section title="Make it look good">
        <ul className={LIST}>
          <li>
            Build depth. Put far things at the back, small and pale, and near
            things at the front, big and dark.
          </li>
          <li>
            Move small things. One large still painting with a few moving parts
            looks richer than everything moving at once.
          </li>
          <li>
            Let things that move reach past the edge of the painting. Otherwise
            a cloud that drifts shows where its picture was cut.
          </li>
          <li>
            Vary the times. Seconds like 5, 7 and 11 never line up, so the scene
            never seems to repeat.
          </li>
          <li>
            Use pictures you made or are allowed to use. Your own photos and the
            children&apos;s drawings are best.
          </li>
        </ul>
      </Section>

      <Section title="Limits">
        <p>These keep a TV smooth and everyone comfortable.</p>
        <ul className={LIST}>
          <li>
            The zip can be {LIMITS.zipBytes / 1024 / 1024} MB, and each picture{" "}
            {LIMITS.pictureBytes / 1024 / 1024} MB. Saving as WebP makes a big
            difference.
          </li>
          <li>
            A theme can have {LIMITS.pictures} pictures, no longer than{" "}
            {LIMITS.pictureSide} pixels on a side, and{" "}
            {LIMITS.pixels / 1_000_000} million pixels together. A full painting
            is about 2 million.
          </li>
          <li>
            It can have {LIMITS.layers} layers, and {LIMITS.pieces} pieces when
            you count every copy.
          </li>
          <li>
            All the moving layers together can cover the screen{" "}
            {LIMITS.movingScreens} times. For a row of drawings, each drawing
            counts.
          </li>
          <li>
            Nothing may flash more than {LIMITS.lightChangesPerSecond} times a
            second, because that can make some people ill. The upload page
            checks the movements. If you draw a flip book, please keep it calm
            too.
          </li>
          <li>A family can keep {LIMITS.themes} themes at a time.</li>
        </ul>
      </Section>

      <Section title="For parents">
        <ul className={LIST}>
          <li>
            Only your family can see your themes and their pictures. They are
            kept until someone in the family removes them.
          </li>
          <li>
            Anyone in the family can add or remove a theme. Each screen chooses
            its own, so nobody else&apos;s changes when you pick one.
          </li>
          <li>
            A theme is only pictures, colours and movement. It can&apos;t run
            programs, open other sites, or change settings, sign-in or messages.
          </li>
          <li>
            On a device set to reduce motion, every theme stands still. Mzizi,
            the normal look, is always there to go back to.
          </li>
        </ul>
      </Section>
    </main>
  );
}
