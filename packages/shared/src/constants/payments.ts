export const PAYMENT_METHODS = ['ONLINE', 'MANUAL'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = [
  'PENDING',
  'PENDING_REVIEW',
  'SUCCESS',
  'FAILED',
  'REJECTED',
  'CANCELLED',
  'REFUNDED',
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/**
 * Bank slip upload limits. Kept small on purpose: big files cost disk/memory and give attackers room.
 * Photos are shrunk in the browser before upload (≈200–500 KB), so 2 MB is generous.
 */
export const SLIP_IMAGE_MAX_BYTES = 2 * 1024 * 1024;
/** Bank e-receipts are usually well under 200 KB. */
export const SLIP_PDF_MAX_BYTES = 1 * 1024 * 1024;
/** Largest accepted upload of any type (used for the request size limit). */
export const SLIP_MAX_BYTES = Math.max(SLIP_IMAGE_MAX_BYTES, SLIP_PDF_MAX_BYTES);
/** A slip is one or two pages; more suggests something that isn't a slip. */
export const SLIP_PDF_MAX_PAGES = 5;
/** Longest image side in pixels. Blocks "image bombs" (tiny files that decode to huge bitmaps). */
export const SLIP_IMAGE_MAX_DIMENSION = 6000;
/** Browser-side resize target for photos. */
export const SLIP_IMAGE_RESIZE_TO = 1600;
/** Slip uploads allowed per student per 24 hours. */
export const SLIP_DAILY_LIMIT = 10;
export const SLIP_MIME_TYPES = ['image/jpeg', 'image/png', 'application/pdf'] as const;
