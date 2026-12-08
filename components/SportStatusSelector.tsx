"use client";

import { SPORTS, type Status } from "@/lib/constants";
import styles from "./SportStatusSelector.module.css";

type Props = {
  selectedSports: string[];
  onSportsChange: (sports: string[]) => void;
  status: Status;
  onStatusChange: (status: Status) => void;
};

export function SportStatusSelector({ selectedSports, onSportsChange, status, onStatusChange }: Props) {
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
        <span className={styles.label}>Status</span>
        <select
          className={styles.select}
          value={status}
          onChange={(e) => onStatusChange(e.target.value as Status)}
        >
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="any">Any Status</option>
        </select>
      </div>
    </div>
  );
}
