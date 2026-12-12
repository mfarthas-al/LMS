-- AlterTable
ALTER TABLE "Course" ADD COLUMN     "teacherSharePercent" INTEGER;

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "teacherId" TEXT,
ADD COLUMN     "teacherShareCents" INTEGER,
ADD COLUMN     "teacherSharePercent" INTEGER;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "sharePercent" INTEGER;

-- CreateTable
CREATE TABLE "TeacherPayout" (
    "id" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "method" TEXT NOT NULL,
    "reference" TEXT,
    "paidOn" TIMESTAMP(3) NOT NULL,
    "note" TEXT,
    "adjustsId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TeacherPayout_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Expense" (
    "id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "spentOn" TIMESTAMP(3) NOT NULL,
    "description" TEXT NOT NULL,
    "receiptStorageKey" TEXT,
    "receiptMimeType" TEXT,
    "receiptSizeBytes" INTEGER,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TeacherPayout_teacherId_paidOn_idx" ON "TeacherPayout"("teacherId", "paidOn");

-- CreateIndex
CREATE INDEX "TeacherPayout_paidOn_idx" ON "TeacherPayout"("paidOn");

-- CreateIndex
CREATE INDEX "Expense_spentOn_idx" ON "Expense"("spentOn");

-- CreateIndex
CREATE INDEX "Payment_teacherId_status_idx" ON "Payment"("teacherId", "status");

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeacherPayout" ADD CONSTRAINT "TeacherPayout_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeacherPayout" ADD CONSTRAINT "TeacherPayout_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeacherPayout" ADD CONSTRAINT "TeacherPayout_adjustsId_fkey" FOREIGN KEY ("adjustsId") REFERENCES "TeacherPayout"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Backfill: payments approved before shares existed go to the subject's teacher at the default 80%.
UPDATE "Payment" p
SET "teacherId" = c."teacherId",
    "teacherSharePercent" = 80,
    "teacherShareCents" = ROUND(p."amountCents" * 80 / 100.0)::int
FROM "Course" c
WHERE p."courseId" = c."id" AND p."status" = 'SUCCESS' AND p."teacherId" IS NULL;
