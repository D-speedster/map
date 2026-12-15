-- CreateTable
CREATE TABLE "PlanSourceAlias" (
    "sourceId" TEXT NOT NULL,
    "planId" TEXT,
    "planName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlanSourceAlias_pkey" PRIMARY KEY ("sourceId")
);

-- AddForeignKey
ALTER TABLE "PlanSourceAlias" ADD CONSTRAINT "PlanSourceAlias_planId_fkey" FOREIGN KEY ("planId") REFERENCES "Plan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

