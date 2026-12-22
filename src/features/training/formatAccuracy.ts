// Whole percentage for summaries. Rounding alone would show 207 of 208 as 100%
// and 1 of 208 as 0%, so both ends are kept for exact results.
export function formatAccuracy(
  percent: number,
  language: string | undefined,
): string {
  const whole =
    percent > 0 && percent < 100
      ? Math.min(99, Math.max(1, Math.round(percent)))
      : percent
  return new Intl.NumberFormat(language, {
    style: 'percent',
    maximumFractionDigits: 0,
  }).format(whole / 100)
}
