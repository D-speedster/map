-- CreateTable
CREATE TABLE "TaxInvoiceBatch" (
    "id" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "vatPercent" INTEGER NOT NULL DEFAULT 10,
    "gatewayTotal" DECIMAL(18,0),
    "gatewayCount" INTEGER,
    "finalizedAt" TIMESTAMP(3),
    "finalizedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TaxInvoiceBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaxInvoice" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "section" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "serial" INTEGER,
    "sourceInvoiceId" TEXT,
    "buyerName" TEXT NOT NULL DEFAULT '',
    "nationalId" TEXT NOT NULL DEFAULT '',
    "postalCode" TEXT NOT NULL DEFAULT '',
    "projectCode" TEXT NOT NULL DEFAULT '',
    "planName" TEXT NOT NULL DEFAULT '',
    "unitPrice" DECIMAL(18,0) NOT NULL,
    "months" INTEGER NOT NULL,
    "discount" DECIMAL(18,0) NOT NULL DEFAULT 0,
    "collectedVia" TEXT NOT NULL DEFAULT '',
    "paidAmount" DECIMAL(18,0),
    "paidAt" TIMESTAMP(3),
    "reviewed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TaxInvoice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TaxInvoiceBatch_year_month_key" ON "TaxInvoiceBatch"("year", "month");

-- CreateIndex
CREATE UNIQUE INDEX "TaxInvoice_serial_key" ON "TaxInvoice"("serial");

-- CreateIndex
CREATE UNIQUE INDEX "TaxInvoice_sourceInvoiceId_key" ON "TaxInvoice"("sourceInvoiceId");

-- CreateIndex
CREATE INDEX "TaxInvoice_batchId_section_position_idx" ON "TaxInvoice"("batchId", "section", "position");

-- AddForeignKey
ALTER TABLE "TaxInvoiceBatch" ADD CONSTRAINT "TaxInvoiceBatch_finalizedById_fkey" FOREIGN KEY ("finalizedById") REFERENCES "AdminUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaxInvoice" ADD CONSTRAINT "TaxInvoice_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "TaxInvoiceBatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

