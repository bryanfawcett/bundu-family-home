/**
 * The backdrop: a December dusk over the savanna, with balancing rocks, a
 * flat-topped acacia and fireflies. Decorative, so it is hidden from
 * assistive tech.
 */

const FIREFLIES = Array.from({ length: 14 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  bottom: 3 + ((i * 53) % 40),
  delay: -((i * 1.7) % 9),
  duration: 6 + ((i * 7) % 6),
}));

const STARS = Array.from({ length: 44 }, (_, i) => ({
  x: (i * 617 + 40) % 1600,
  y: (i * 211 + 18) % 330,
  r: i % 7 === 0 ? 2.6 : 1.4,
}));

export function SavannaScene() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-(image:--sky)"
    >
      <svg
        viewBox="0 0 1600 900"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-0 h-full w-full"
      >
        <g className="fill-stone-50 opacity-70">
          {STARS.map((star) => (
            <circle
              key={`${star.x}-${star.y}`}
              cx={star.x}
              cy={star.y}
              r={star.r}
            />
          ))}
        </g>
        <circle
          cx="1130"
          cy="640"
          r="150"
          className="fill-(--mango) opacity-20"
        />
        <circle cx="1130" cy="640" r="104" className="fill-(--mango)" />

        <path
          className="fill-(--hill-far)"
          d="M0 690 Q170 610 360 668 T760 650 Q960 596 1180 660 T1600 632 V900 H0Z"
        />
        {/* Balancing rocks */}
        <g className="fill-(--hill-mid)">
          <path d="M1290 730 q8-66 66-68 q74-4 82 68z" />
          <path d="M1306 664 q-4-46 48-52 q62-4 60 40 q-4 26-108 12z" />
          <path d="M1334 612 q4-42 40-42 q40 2 32 42z" />
        </g>
        <path
          className="fill-(--hill-mid)"
          d="M0 760 Q240 692 520 744 T1040 738 T1600 714 V900 H0Z"
        />
        {/* Acacia */}
        <g className="fill-(--hill-near)">
          <path d="M930 800 q10-86-22-136 l12-5 q22 38 25 74 q10-44 40-80 l11 7 q-42 62-40 140z" />
          <path d="M800 664 q14-44 92-52 q48-34 118-14 q82 0 104 50 q-60 24-150 14 q-90 18-164 2z" />
        </g>
        <path
          className="fill-(--hill-near)"
          d="M0 826 Q300 768 700 812 T1600 790 V900 H0Z"
        />
      </svg>
      {FIREFLIES.map((fly) => (
        <span
          key={`${fly.left}-${fly.bottom}`}
          className="firefly"
          style={{
            left: `${fly.left}%`,
            bottom: `${fly.bottom}%`,
            animationDelay: `${fly.delay}s`,
            animationDuration: `${fly.duration}s`,
          }}
        />
      ))}
    </div>
  );
}
