/** Shared display formatting for metrics; Roboto Mono carries tabular figures. */

export function formatMetric(value: number, fractionDigits = 1): string {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: fractionDigits,
  });
}
