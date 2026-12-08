import { useCallback, useEffect, useRef, useState } from "react";

export function useGameTimer() {
  const [elapsedMs, setElapsedMs] = useState(0);
  const [running, setRunning] = useState(true);
  const startRef = useRef(Date.now());
  const intervalRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  useEffect(() => {
    intervalRef.current = setInterval(() => {
      setElapsedMs(Date.now() - startRef.current);
    }, 100);
    return () => clearInterval(intervalRef.current);
  }, []);

  const stop = useCallback(() => {
    setRunning(false);
    clearInterval(intervalRef.current);
    setElapsedMs(Date.now() - startRef.current);
  }, []);

  return { elapsedMs, running, stop };
}

export function formatElapsed(ms: number): string {
  const totalSeconds = ms / 1000;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = (totalSeconds % 60).toFixed(1).padStart(4, "0");
  return `${minutes.toString().padStart(2, "0")}:${seconds}`;
}
