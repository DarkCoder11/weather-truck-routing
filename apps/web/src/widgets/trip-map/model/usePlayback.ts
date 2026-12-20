import { useEffect, useState } from "react";

const HOURS_PER_SECOND = 4;

/** The forecast hour, and a play button that moves it forward until the last hour. */
export function usePlayback(lastHour: number) {
  const [hour, setHour] = useState(0);
  const [wasStarted, setWasStarted] = useState(false);

  const isFinished = hour >= lastHour;
  const isPlaying = wasStarted && !isFinished;

  useEffect(() => {
    if (!isPlaying) {
      return;
    }

    let previous = performance.now();
    let frame = requestAnimationFrame(advance);

    function advance(now: number) {
      const step = ((now - previous) / 1000) * HOURS_PER_SECOND;

      previous = now;
      setHour((current) => Math.min(lastHour, current + step));
      frame = requestAnimationFrame(advance);
    }

    return () => cancelAnimationFrame(frame);
  }, [isPlaying, lastHour]);

  function togglePlay() {
    if (isFinished) {
      setHour(0);
    }

    setWasStarted(!isPlaying);
  }

  function seek(nextHour: number) {
    setWasStarted(false);
    setHour(nextHour);
  }

  return { hour, isPlaying, togglePlay, seek };
}
