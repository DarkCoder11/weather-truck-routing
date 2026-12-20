/** Severity at every forecast point for a time between two forecast hours. */
export function valuesAt(hourly: number[][], hour: number): Float32Array {
  const before = Math.floor(hour);
  const share = hour - before;

  return Float32Array.from(hourly, (values) => {
    const after = values[before + 1] ?? values[before];

    return values[before] * (1 - share) + after * share;
  });
}
