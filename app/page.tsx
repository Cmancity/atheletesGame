"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { SportModeSelector } from "@/components/SportModeSelector";
import type { Mode } from "@/lib/constants";
import styles from "./page.module.css";

export default function Home() {
  const router = useRouter();
  const [sports, setSports] = useState<string[]>(["NFL"]);
  const [mode, setMode] = useState<Mode>("current");

  function startGame() {
    const params = new URLSearchParams({ sports: sports.join(","), mode });
    router.push(`/play?${params.toString()}`);
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>Name 100 Athletes</h1>
        <p className={styles.subtitle}>
          Pick your sports and a mode, then race the clock to name 100 athletes.
        </p>
        <SportModeSelector
          selectedSports={sports}
          onSportsChange={setSports}
          mode={mode}
          onModeChange={setMode}
        />
        <button className={styles.startButton} onClick={startGame} disabled={sports.length === 0}>
          Start Game
        </button>
        <div className={styles.links}>
          <Link href="/leaderboard">View Leaderboard →</Link>
        </div>
      </div>
    </div>
  );
}
