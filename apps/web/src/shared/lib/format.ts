export function formatDuration(seconds: number): string {
  const minutes = Math.round(seconds / 60);

  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export const formatMiles = (miles: number): string => `${formatNumber(Math.round(miles))} mi`;

export const formatNumber = (value: number): string => value.toLocaleString("en-US");
