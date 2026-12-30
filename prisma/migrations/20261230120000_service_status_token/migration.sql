CREATE TABLE "ServiceStatusToken" (
  "id" INTEGER PRIMARY KEY CHECK ("id" = 1),
  "ciphertext" TEXT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
