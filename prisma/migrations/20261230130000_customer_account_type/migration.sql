ALTER TABLE "Customer" ADD COLUMN "sourceUserId" TEXT, ADD COLUMN "accountType" TEXT;
CREATE INDEX "Customer_sourceUserId_idx" ON "Customer"("sourceUserId");
CREATE INDEX "Customer_accountType_idx" ON "Customer"("accountType");
