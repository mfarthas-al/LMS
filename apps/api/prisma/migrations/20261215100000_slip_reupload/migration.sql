-- A rejected slip may be sent again: the same file is only refused while another payment using it
-- is pending or approved (checked in ManualPaymentService under an advisory lock).
DROP INDEX "Payment_slipSha256_key";
CREATE INDEX "Payment_slipSha256_idx" ON "Payment"("slipSha256");
