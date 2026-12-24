/** WCAG contrast between two #rrggbb colours, from 1 to 21. */

const channels = (hex: string) =>
  [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);

const luminance = (rgb: number[]) => {
  const [r, g, b] = rgb.map((value) =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** `strength` is how solid the text is, as in Tailwind's text-white/70. */
export function contrast(text: string, behind: string, strength = 1): number {
  const back = channels(behind);
  const front = channels(text).map(
    (value, i) => value * strength + back[i] * (1 - strength),
  );
  const [light, dark] = [luminance(front), luminance(back)].sort(
    (a, b) => b - a,
  );
  return (light + 0.05) / (dark + 0.05);
}
