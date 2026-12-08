"use client";

import { SPORTS, type Mode } from "@/lib/constants";
import styles from "./SportModeSelector.module.css";

type Props = {
  selectedSports: string[];
  onSportsChange: (sports: string[]) => void;
  mode: Mode;
  onModeChange: (mode: Mode) => void;
};

export function SportModeSelector({ selectedSports, onSportsChange, mode, onModeChange }: Props) {
  function toggleSport(sport: string) {
    if (selectedSports.includes(sport)) {
      onSportsChange(selectedSports.filter((s) => s !== sport));
    } else {
      onSportsChange([...selectedSports, sport]);
    }
  }

  return (
    <div>
      <div className={styles.group}>
        <span className={styles.label}>Sports</span>
        <div className={styles.sportGrid}>
          {SPORTS.map((sport) => (
            <button
              key={sport}
              type="button"
              className={`${styles.sportChip} ${selectedSports.includes(sport) ? styles.sportChipActive : ""}`}
              onClick={() => toggleSport(sport)}
              aria-pressed={selectedSports.includes(sport)}
            >
              {sport}
            </button>
          ))}
        </div>
      </div>
      <div className={styles.group}>
        <span className={styles.label}>Mode</span>
        <select
          className={styles.select}
          value={mode}
          onChange={(e) => onModeChange(e.target.value as Mode)}
        >
          <option value="current">Current</option>
          <option value="alltime">All Time</option>
        </select>
      </div>
    </div>
  );
}
