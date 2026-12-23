-- CreateTable
CREATE TABLE "lender" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "interestRatePct" DECIMAL(5,2) NOT NULL,
    "assessmentBufferPct" DECIMAL(5,2) NOT NULL,
    "rentalIncomeSharePct" DECIMAL(5,2) NOT NULL,
    "cardCommitmentPct" DECIMAL(5,2) NOT NULL,
    "minExpensesSingle" INTEGER NOT NULL,
    "minExpensesCouple" INTEGER NOT NULL,
    "minExpensesPerDependant" INTEGER NOT NULL,
    "maxDti" DECIMAL(4,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lender_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "lender_name_key" ON "lender"("name");
