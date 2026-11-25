export type Losses = Readonly<{ from: string; to: string; low: number; high: number }>;

/**
 * What would reach the intended people out of a delivery, as a range, or
 * nothing for dates the reports do not cover.
 */
export const reaching = (
  delivered: number,
  date: string,
  losses: Losses,
): Readonly<{ least: number; most: number }> | undefined =>
  date < losses.from || date > losses.to
    ? undefined
    : { least: delivered * (1 - losses.high), most: delivered * (1 - losses.low) };
