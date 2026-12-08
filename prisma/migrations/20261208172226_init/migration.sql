-- CreateTable
CREATE TABLE "Athlete" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "sport" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL,
    "team" TEXT
);

-- CreateTable
CREATE TABLE "LeaderboardEntry" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "playerName" TEXT NOT NULL,
    "elapsedMs" INTEGER NOT NULL,
    "mode" TEXT NOT NULL,
    "sports" TEXT NOT NULL,
    "configKey" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "Athlete_sport_isActive_idx" ON "Athlete"("sport", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Athlete_sport_normalizedName_key" ON "Athlete"("sport", "normalizedName");

-- CreateIndex
CREATE INDEX "LeaderboardEntry_configKey_elapsedMs_idx" ON "LeaderboardEntry"("configKey", "elapsedMs");
