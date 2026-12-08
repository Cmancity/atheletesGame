/*
  Warnings:

  - You are about to drop the column `mode` on the `LeaderboardEntry` table. All the data in the column will be lost.
  - Added the required column `status` to the `LeaderboardEntry` table without a default value. This is not possible if the table is not empty.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_LeaderboardEntry" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "playerName" TEXT NOT NULL,
    "elapsedMs" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "sports" TEXT NOT NULL,
    "configKey" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_LeaderboardEntry" ("configKey", "createdAt", "elapsedMs", "id", "playerName", "sports") SELECT "configKey", "createdAt", "elapsedMs", "id", "playerName", "sports" FROM "LeaderboardEntry";
DROP TABLE "LeaderboardEntry";
ALTER TABLE "new_LeaderboardEntry" RENAME TO "LeaderboardEntry";
CREATE INDEX "LeaderboardEntry_configKey_elapsedMs_idx" ON "LeaderboardEntry"("configKey", "elapsedMs");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
