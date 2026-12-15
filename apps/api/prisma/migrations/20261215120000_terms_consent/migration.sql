-- When the user agreed to the terms and privacy policy at sign-up.
ALTER TABLE "User" ADD COLUMN "termsAcceptedAt" TIMESTAMP(3);
