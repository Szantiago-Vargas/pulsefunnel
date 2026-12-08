export function formatDecimalEs(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) {
    return `0${decimals > 0 ? `,${"0".repeat(decimals)}` : ""}`;
  }
  return value.toFixed(decimals).replace(".", ",");
}

export function formatPercentEs(value: number, decimals = 2): string {
  // Spanish convention in this UI keeps the decimal comma but never inserts
  // a space before the percent sign, so every surface formats identically.
  return `${formatDecimalEs(value, decimals)}%`;
}
