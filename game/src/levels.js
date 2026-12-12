// Level table: each night the labyrinth grows, darkens and hides more fireflies.
export const LEVELS = [
  { name: 'First Hedge', size: 13, fireflies: 5, lantern: 4.6, braidNote: 'a gentle garden maze' },
  { name: 'Moonlit Rows', size: 17, fireflies: 7, lantern: 4.4, braidNote: 'longer rows, deeper dark' },
  { name: 'The Sunken Court', size: 21, fireflies: 9, lantern: 4.2, braidNote: 'loops and false promises' },
  { name: 'Thorn Cathedral', size: 25, fireflies: 11, lantern: 4.0, braidNote: 'tall hedges, thin light' },
  { name: 'The Long Night', size: 29, fireflies: 13, lantern: 3.9, braidNote: 'the whole dark garden' },
];

export function levelSpec(levelNumber) {
  const base = LEVELS[Math.min(levelNumber - 1, LEVELS.length - 1)];
  const extra = Math.max(0, levelNumber - LEVELS.length);
  return {
    ...base,
    name: extra > 0 ? `${base.name} +${extra}` : base.name,
    size: base.size + extra * 4,
    fireflies: base.fireflies + extra * 2,
  };
}

// Par is a brisk walk along the true solution; stars reward beating it.
export function parSeconds(solutionSteps) {
  return Math.max(12, Math.round(solutionSteps * 0.85));
}

export function starRating(seconds, steps, solutionSteps, firefliesGot, firefliesTotal, par) {
  let stars = 1; // one for finding the gate at all
  if (seconds <= par * 1.5 && steps <= solutionSteps * 2.4) stars++;
  if (firefliesTotal > 0 && firefliesGot >= Math.ceil(firefliesTotal / 2)) stars++;
  return stars;
}
