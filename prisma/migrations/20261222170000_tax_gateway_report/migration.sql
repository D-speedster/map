-- AlterTable
ALTER TABLE "TaxInvoiceBatch" DROP COLUMN "gatewayCount",
DROP COLUMN "gatewayTotal",
ADD COLUMN     "gatewayRows" JSONB;

