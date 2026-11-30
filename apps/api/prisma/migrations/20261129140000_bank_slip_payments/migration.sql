-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "paidAt" TIMESTAMP(3),
ADD COLUMN     "slipAmountCents" INTEGER,
ADD COLUMN     "slipMimeType" TEXT,
ADD COLUMN     "slipReference" TEXT,
ADD COLUMN     "slipSha256" TEXT,
ADD COLUMN     "slipSizeBytes" INTEGER;

-- CreateTable
CREATE TABLE "Setting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Setting_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "Enrollment_studentId_courseId_key" ON "Enrollment"("studentId", "courseId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_slipSha256_key" ON "Payment"("slipSha256");

