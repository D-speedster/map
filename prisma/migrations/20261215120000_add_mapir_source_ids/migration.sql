-- AlterTable
ALTER TABLE "Customer" ADD COLUMN     "sourceId" TEXT;

-- AlterTable
ALTER TABLE "Plan" ADD COLUMN     "sourceId" TEXT;

-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN     "sourceId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Customer_sourceId_key" ON "Customer"("sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "Plan_sourceId_key" ON "Plan"("sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "Subscription_sourceId_key" ON "Subscription"("sourceId");

