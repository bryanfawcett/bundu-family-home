/**
 * What Mzizi's profile card works out (mzizi-profile-card, 4.57.0), on its own
 * because the phone and tablet app draws the same card.
 */

/** Up to two initials: the first letter of the first word and of the last. */
export function profileInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters =
    words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return letters
    .map((word) => Array.from(word)[0])
    .join("")
    .toLocaleUpperCase();
}

const R = 35;

/** The band of hexagons, for a picture of 1080 by 150. */
export const HEXAGONS = Array.from({ length: 22 }, (_, column) =>
  Array.from({ length: 4 }, (_, row) => {
    const x = column * 1.5 * R;
    const y = (row + (column % 2) / 2) * Math.sqrt(3) * R;
    const points = [0, 1, 2, 3, 4, 5].map((corner) => {
      const angle = (Math.PI / 3) * corner;
      return `${(x + R * 0.95 * Math.cos(angle)).toFixed(1)},${(y + R * 0.95 * Math.sin(angle)).toFixed(1)}`;
    });
    return {
      points: points.join(" "),
      /** Which of the seven minerals, from cobalt to copper. */
      tone: (column * 3 + row * 2) % 7,
    };
  }),
).flat();
