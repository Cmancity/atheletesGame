"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { SportModeSelector } from "@/components/SportModeSelector";
import { sortSports, type Mode } from "@/lib/constants";
import { formatElapsed } from "@/lib/useGameTimer";
import styles from "./leaderboard.module.css";

type Entry = { playerName: string; elapsedMs: number; createdAt: string };

export default function LeaderboardPage() {
  return (
    <Suspense>
      <LeaderboardView />
    </Suspense>
  );
}

function LeaderboardView() {
  const searchParams = useSearchParams();
  const [sports, setSports] = useState<string[]>(
    sortSports((searchParams.get("sports") ?? "NFL").split(",").filter(Boolean))
  );
  const [mode, setMode] = useState<Mode>((searchParams.get("mode") as Mode) ?? "current");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!sports.length) {
      setEntries([]);
      return;
    }
    setLoading(true);
    const params = new URLSearchParams({ sports: sports.join(","), mode });
    fetch(`/api/leaderboard?${params.toString()}`)
      .then((res) => res.json())
      .then((data) => setEntries(data.entries ?? []))
      .finally(() => setLoading(false));
  }, [sports, mode]);

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>Leaderboard</h1>
        <SportModeSelector
          selectedSports={sports}
          onSportsChange={setSports}
          mode={mode}
          onModeChange={setMode}
        />

        {loading ? (
          <p className={styles.empty}>Loading...</p>
        ) : entries.length === 0 ? (
          <p className={styles.empty}>No runs yet for this configuration — be the first!</p>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>#</th>
                <th>Player</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry, i) => (
                <tr key={`${entry.playerName}-${entry.createdAt}`}>
                  <td>{i + 1}</td>
                  <td>{entry.playerName}</td>
                  <td>{formatElapsed(entry.elapsedMs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <div>
          <Link className={styles.backLink} href="/">
            ← Back to Start
          </Link>
        </div>
      </div>
    </div>
  );
}
