"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { SportStatusSelector } from "@/components/SportStatusSelector";
import type { Status } from "@/lib/constants";
import styles from "./page.module.css";

export default function Home() {
  const router = useRouter();
  const [sports, setSports] = useState<string[]>(["NFL"]);
  const [status, setStatus] = useState<Status>("active");

  function startGame() {
    const params = new URLSearchParams({ sports: sports.join(","), status });
    router.push(`/play?${params.toString()}`);
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <h1 className={styles.title}>How fast can you name 100 athletes?</h1>
        <p className={styles.subtitle}>
          Pick your sports and a status, then race the clock to name 100 athletes.
        </p>
        <SportStatusSelector
          selectedSports={sports}
          onSportsChange={setSports}
          status={status}
          onStatusChange={setStatus}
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
