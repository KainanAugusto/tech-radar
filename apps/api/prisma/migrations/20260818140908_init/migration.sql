-- CreateEnum
CREATE TYPE "Category" AS ENUM ('WEB', 'FRONTEND', 'BACKEND', 'FULLSTACK', 'DATABASE', 'DEVOPS', 'AI_ML', 'MOBILE', 'DESKTOP', 'CLI');

-- CreateEnum
CREATE TYPE "RepoSource" AS ENUM ('SEED', 'DISCOVERED');

-- CreateEnum
CREATE TYPE "SnapshotSource" AS ENUM ('LIVE', 'BACKFILL');

-- CreateEnum
CREATE TYPE "HistoryQuality" AS ENUM ('BUILDING', 'PARTIAL', 'FULL');

-- CreateEnum
CREATE TYPE "CollectorRunKind" AS ENUM ('DAILY_SNAPSHOT', 'BACKFILL', 'DISCOVERY');

-- CreateEnum
CREATE TYPE "CollectorRunStatus" AS ENUM ('RUNNING', 'SUCCESS', 'PARTIAL', 'FAILED');

-- CreateTable
CREATE TABLE "Repository" (
    "id" TEXT NOT NULL,
    "githubId" INTEGER NOT NULL,
    "owner" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "url" TEXT NOT NULL,
    "homepage" TEXT,
    "language" TEXT,
    "categories" "Category"[],
    "source" "RepoSource" NOT NULL DEFAULT 'SEED',
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "pushedAt" TIMESTAMP(3),
    "githubCreatedAt" TIMESTAMP(3),
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastFetchedAt" TIMESTAMP(3),
    "fetchErrorCount" INTEGER NOT NULL DEFAULT 0,
    "lastFetchError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Repository_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Snapshot" (
    "id" TEXT NOT NULL,
    "repositoryId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "stars" INTEGER NOT NULL,
    "forks" INTEGER,
    "contributors" INTEGER,
    "openIssuesAndPrs" INTEGER,
    "commits30d" INTEGER,
    "watchers" INTEGER,
    "source" "SnapshotSource" NOT NULL DEFAULT 'LIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Snapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RepositoryMetrics" (
    "id" TEXT NOT NULL,
    "repositoryId" TEXT NOT NULL,
    "computedAt" TIMESTAMP(3) NOT NULL,
    "stars" INTEGER NOT NULL,
    "forks" INTEGER,
    "contributors" INTEGER,
    "openIssuesAndPrs" INTEGER,
    "commits30d" INTEGER,
    "starsDelta7" INTEGER,
    "starsDelta30" INTEGER,
    "starsPct30" DOUBLE PRECISION,
    "forksDelta30" INTEGER,
    "contributorsDelta30" INTEGER,
    "starsRate7" DOUBLE PRECISION,
    "starsRate30" DOUBLE PRECISION,
    "forksRate30" DOUBLE PRECISION,
    "contributorsRate30" DOUBLE PRECISION,
    "growthScore" INTEGER,
    "momentumScore" INTEGER,
    "hiddenGemScore" INTEGER,
    "daysTracked" INTEGER NOT NULL,
    "historyQuality" "HistoryQuality" NOT NULL,
    "scoreComponents" JSONB,

    CONSTRAINT "RepositoryMetrics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CollectorRun" (
    "id" TEXT NOT NULL,
    "kind" "CollectorRunKind" NOT NULL,
    "status" "CollectorRunStatus" NOT NULL DEFAULT 'RUNNING',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "reposProcessed" INTEGER NOT NULL DEFAULT 0,
    "reposOk" INTEGER NOT NULL DEFAULT 0,
    "reposFailed" INTEGER NOT NULL DEFAULT 0,
    "snapshotsWritten" INTEGER NOT NULL DEFAULT 0,
    "requestsUsed" INTEGER NOT NULL DEFAULT 0,
    "rateLimitRemaining" INTEGER,
    "error" TEXT,

    CONSTRAINT "CollectorRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Repository_githubId_key" ON "Repository"("githubId");

-- CreateIndex
CREATE INDEX "Repository_active_archived_idx" ON "Repository"("active", "archived");

-- CreateIndex
CREATE INDEX "Repository_language_idx" ON "Repository"("language");

-- CreateIndex
CREATE UNIQUE INDEX "Repository_owner_name_key" ON "Repository"("owner", "name");

-- CreateIndex
CREATE INDEX "Snapshot_repositoryId_date_idx" ON "Snapshot"("repositoryId", "date");

-- CreateIndex
CREATE INDEX "Snapshot_date_idx" ON "Snapshot"("date");

-- CreateIndex
CREATE UNIQUE INDEX "Snapshot_repositoryId_date_key" ON "Snapshot"("repositoryId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "RepositoryMetrics_repositoryId_key" ON "RepositoryMetrics"("repositoryId");

-- CreateIndex
CREATE INDEX "RepositoryMetrics_growthScore_idx" ON "RepositoryMetrics"("growthScore");

-- CreateIndex
CREATE INDEX "RepositoryMetrics_hiddenGemScore_idx" ON "RepositoryMetrics"("hiddenGemScore");

-- CreateIndex
CREATE INDEX "RepositoryMetrics_momentumScore_idx" ON "RepositoryMetrics"("momentumScore");

-- CreateIndex
CREATE INDEX "CollectorRun_kind_startedAt_idx" ON "CollectorRun"("kind", "startedAt");

-- CreateIndex
CREATE INDEX "CollectorRun_startedAt_idx" ON "CollectorRun"("startedAt");

-- AddForeignKey
ALTER TABLE "Snapshot" ADD CONSTRAINT "Snapshot_repositoryId_fkey" FOREIGN KEY ("repositoryId") REFERENCES "Repository"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RepositoryMetrics" ADD CONSTRAINT "RepositoryMetrics_repositoryId_fkey" FOREIGN KEY ("repositoryId") REFERENCES "Repository"("id") ON DELETE CASCADE ON UPDATE CASCADE;
