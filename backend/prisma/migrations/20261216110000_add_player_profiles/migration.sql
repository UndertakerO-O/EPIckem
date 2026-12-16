CREATE TABLE "PlayerProfile" (
    "id" TEXT NOT NULL,
    "neonAuthUserId" TEXT,
    "nickname" TEXT NOT NULL,
    "nicknameKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PlayerProfile_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Registration" ADD COLUMN "playerProfileId" TEXT;

CREATE UNIQUE INDEX "PlayerProfile_neonAuthUserId_key" ON "PlayerProfile"("neonAuthUserId");
CREATE UNIQUE INDEX "PlayerProfile_nicknameKey_key" ON "PlayerProfile"("nicknameKey");
CREATE UNIQUE INDEX "Registration_tournamentId_playerProfileId_key" ON "Registration"("tournamentId", "playerProfileId");

ALTER TABLE "Registration" ADD CONSTRAINT "Registration_playerProfileId_fkey" FOREIGN KEY ("playerProfileId") REFERENCES "PlayerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
