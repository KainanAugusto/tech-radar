CREATE TABLE "DataJobLease" (
  "key" TEXT NOT NULL,
  "owner" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DataJobLease_pkey" PRIMARY KEY ("key")
);
CREATE TABLE "GithubRepositoryCache" (
  "githubId" INTEGER NOT NULL,
  "etag" TEXT NOT NULL,
  "data" JSONB NOT NULL,
  "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GithubRepositoryCache_pkey" PRIMARY KEY ("githubId")
);
