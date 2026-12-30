/** Kiest de stand waar een sheet naartoe veert; een snelle veeg telt zwaarder dan de afstand. */
export function settle(offset: number, velocity: number, stops: number[]) {
  const aim = offset + velocity * 220
  return stops.reduce((best, stop) => (Math.abs(stop - aim) < Math.abs(best - aim) ? stop : best))
}
