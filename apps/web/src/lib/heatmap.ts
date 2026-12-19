/** Heatmap colour scale: paper for nothing, then four shades of ink blue. */
export const SHADES = ['#ece6db', '#c9d3e6', '#8fa3c8', '#4f6aa0', '#24365c'];

export function shadeFor(words: number) {
  if (words <= 0) return SHADES[0]!;
  if (words < 250) return SHADES[1]!;
  if (words < 750) return SHADES[2]!;
  if (words < 1500) return SHADES[3]!;
  return SHADES[4]!;
}
