"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import Link from "next/link";
import { GAME_TARGET, sortSports, type Status } from "@/lib/constants";
import { useGameTimer, formatElapsed } from "@/lib/useGameTimer";
import styles from "./play.module.css";

type Feedback = { kind: "ok" | "error"; message: string } | null;

const STATUS_LABEL: Record<Status, string> = {
  active: "Active",
  inactive: "Inactive",
  any: "Any Status",
};

export default function PlayPage() {
  return (
    <Suspense>
      <PlayGame />
    </Suspense>
  );
}

function PlayGame() {
  const searchParams = useSearchParams();
  const sports = sortSports((searchParams.get("sports") ?? "").split(",").filter(Boolean));
  const status = (searchParams.get("status") as Status) ?? "active";

  const { elapsedMs, running, stop } = useGameTimer();
  const [accepted, setAccepted] = useState<string[]>([]);
  const [input, setInput] = useState("");
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [submitting, setSubmitting] = useState(false);

  const done = accepted.length >= GAME_TARGET;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const name = input.trim();
    if (!name || done || submitting) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/game/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, sports, status, alreadyAccepted: accepted }),
      });
      const data = await res.json();

      if (data.valid) {
        const next = [...accepted, data.matchedName as string];
        setAccepted(next);
        setInput("");
        setFeedback({ kind: "ok", message: `✓ ${data.matchedName}` });
        if (next.length >= GAME_TARGET) {
          stop();
        }
      } else if (data.reason === "duplicate") {
        setFeedback({ kind: "error", message: "Already named that one." });
      } else {
        setFeedback({ kind: "error", message: "Not a match — try again." });
      }
    } catch {
      setFeedback({ kind: "error", message: "Something went wrong — try again." });
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return <EndScreen elapsedMs={elapsedMs} sports={sports} status={status} />;
  }

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <Link className={styles.homeLink} href="/">
          ⌂ Home
        </Link>
      </div>

      <div className={styles.header}>
        <span className={styles.config}>
          {sports.join(" + ")} · {STATUS_LABEL[status]}
        </span>
        <div className={styles.timer}>{formatElapsed(elapsedMs)}</div>
        <div className={styles.progress}>
          {accepted.length} / {GAME_TARGET}
        </div>
      </div>

      <form className={styles.form} onSubmit={handleSubmit}>
        <input
          className={styles.input}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type an athlete's name..."
          autoFocus
          disabled={!running}
        />
        <button className={styles.submitButton} type="submit" disabled={submitting || !running}>
          Add
        </button>
      </form>

      <div
        className={`${styles.feedback} ${
          feedback?.kind === "error" ? styles.feedbackError : feedback?.kind === "ok" ? styles.feedbackOk : ""
        }`}
      >
        {feedback?.message ?? ""}
      </div>

      <ul className={styles.list}>
        {accepted
          .slice()
          .reverse()
          .map((name) => (
            <li key={name} className={styles.listItem}>
              {name}
            </li>
          ))}
      </ul>
    </div>
  );
}

function EndScreen({ elapsedMs, sports, status }: { elapsedMs: number; sports: string[]; status: Status }) {
  const [playerName, setPlayerName] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const router = useRouter();

  async function handleSubmitScore(e: React.FormEvent) {
    e.preventDefault();
    if (!playerName.trim() || submitting) return;
    setSubmitting(true);
    try {
      await fetch("/api/leaderboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerName: playerName.trim(), elapsedMs, sports, status }),
      });
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  }

  const leaderboardHref = `/leaderboard?${new URLSearchParams({ sports: sports.join(","), status }).toString()}`;

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <Link className={styles.homeLink} href="/">
          ⌂ Home
        </Link>
      </div>

      <div className={styles.endCard}>
        <h1 className={styles.endTitle}>100 athletes named!</h1>
        <div className={`${styles.timer} ${styles.timerStopped}`}>{formatElapsed(elapsedMs)}</div>

        {!submitted ? (
          <form className={styles.nameForm} onSubmit={handleSubmitScore}>
            <input
              className={styles.input}
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="Your name"
              autoFocus
            />
            <button className={styles.submitButton} type="submit" disabled={submitting}>
              Submit Score
            </button>
          </form>
        ) : (
          <p>Score submitted!</p>
        )}

        <div>
          <Link className={styles.leaderboardLink} href={leaderboardHref}>
            View Leaderboard →
          </Link>
        </div>
        <div>
          <button className={styles.submitButton} style={{ marginTop: "1rem" }} onClick={() => router.push("/")}>
            Play Again
          </button>
        </div>
      </div>
    </div>
  );
}
