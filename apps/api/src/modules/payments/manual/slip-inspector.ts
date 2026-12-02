import { inflateSync } from 'node:zlib';
import {
  SLIP_IMAGE_MAX_BYTES,
  SLIP_IMAGE_MAX_DIMENSION,
  SLIP_PDF_MAX_BYTES,
  SLIP_PDF_MAX_PAGES,
} from '@lms/shared';

export type SlipInspection =
  | { ok: true; mime: 'image/jpeg' | 'image/png' | 'application/pdf'; ext: 'jpg' | 'png' | 'pdf' }
  | { ok: false; code: string; message: string };

const fail = (code: string, message: string): SlipInspection => ({ ok: false, code, message });

/**
 * Decides whether an uploaded payment slip is safe to store and show to admins.
 * The file's real type comes from its first bytes; the browser-sent name and type are ignored.
 * - Images: size limit, and pixel dimensions are read from the header to block "image bombs".
 * - PDFs: size and page limits; rejected if encrypted or if they contain active content
 *   (JavaScript, launch actions, embedded files, form submission, XFA, rich media). Compressed streams are
 *   inflated (with a cap) and scanned too, so nothing can hide inside them.
 */
export function inspectSlip(buf: Buffer): SlipInspection {
  if (isJpeg(buf)) return checkImage(buf, 'jpeg', jpegSize(buf));
  if (isPng(buf)) return checkImage(buf, 'png', pngSize(buf));
  if (buf.subarray(0, 5).toString('latin1') === '%PDF-') return checkPdf(buf);
  return fail('SLIP_TYPE', 'Upload a JPG, PNG or PDF');
}

// ---------- images ----------

function isJpeg(b: Buffer) {
  return b.length >= 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
}
function isPng(b: Buffer) {
  return b.length >= 24 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
}

function pngSize(b: Buffer): { w: number; h: number } | null {
  if (b.subarray(12, 16).toString('latin1') !== 'IHDR') return null;
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

/** Walks JPEG segments to the first SOF (frame header), which holds the dimensions. */
function jpegSize(b: Buffer): { w: number; h: number } | null {
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1]!;
    if (marker === 0xff) {
      i += 1; // fill byte
      continue;
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2; // markers without a length
      continue;
    }
    const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isSof) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}

function checkImage(buf: Buffer, kind: 'jpeg' | 'png', size: { w: number; h: number } | null): SlipInspection {
  if (buf.length > SLIP_IMAGE_MAX_BYTES) {
    return fail('SLIP_TOO_LARGE', `Photos must be ${mb(SLIP_IMAGE_MAX_BYTES)} or smaller`);
  }
  if (!size || size.w === 0 || size.h === 0) return fail('SLIP_INVALID', 'This image file is damaged. Take a new photo.');
  if (size.w > SLIP_IMAGE_MAX_DIMENSION || size.h > SLIP_IMAGE_MAX_DIMENSION) {
    return fail('SLIP_IMAGE_TOO_BIG', `The image is too large (max ${SLIP_IMAGE_MAX_DIMENSION}×${SLIP_IMAGE_MAX_DIMENSION} pixels)`);
  }
  return kind === 'jpeg' ? { ok: true, mime: 'image/jpeg', ext: 'jpg' } : { ok: true, mime: 'image/png', ext: 'png' };
}

// ---------- PDF ----------

/**
 * Names that make a PDF do something when opened. A payment slip never needs them.
 * (/AcroForm alone is allowed: many generators add an empty one; submitting/importing is what's blocked.)
 */
const ACTIVE_CONTENT =
  /\/(JavaScript|JS|Launch|EmbeddedFiles?|RichMedia|XFA|SubmitForm|ImportData|GoToE|GoToR|Sound|Movie)(?![A-Za-z0-9])/;
const PAGE = /\/Type\s*\/Page(?![A-Za-z0-9])/g;
/** Total bytes we're willing to decompress while scanning (stops "zip bombs"). */
const MAX_INFLATED = 16 * 1024 * 1024;

function checkPdf(buf: Buffer): SlipInspection {
  if (buf.length > SLIP_PDF_MAX_BYTES) return fail('SLIP_TOO_LARGE', `PDFs must be ${mb(SLIP_PDF_MAX_BYTES)} or smaller`);

  const parts = [buf.toString('latin1')];
  let inflated = 0;
  const streamStart = /stream\r?\n/g;
  let m: RegExpExecArray | null;
  while ((m = streamStart.exec(parts[0]!))) {
    const start = m.index + m[0].length;
    const end = parts[0]!.indexOf('endstream', start);
    if (end < 0) break;
    streamStart.lastIndex = end;
    try {
      const out = inflateSync(buf.subarray(start, end), { maxOutputLength: MAX_INFLATED - inflated });
      inflated += out.length;
      parts.push(out.toString('latin1'));
    } catch (err) {
      // Not Flate data (e.g. a JPEG inside the PDF) is fine; hitting the cap is not.
      if ((err as { code?: string }).code === 'ERR_BUFFER_TOO_LARGE') {
        return fail('SLIP_PDF_COMPLEX', 'This PDF is too complex. Upload a photo of the slip instead.');
      }
    }
    if (inflated >= MAX_INFLATED) return fail('SLIP_PDF_COMPLEX', 'This PDF is too complex. Upload a photo of the slip instead.');
  }

  // PDF names may hide letters as #xx (e.g. /J#61vaScript); decode before matching.
  const text = parts.join('\n').replace(/#([0-9A-Fa-f]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16)));

  if (/\/Encrypt(?![A-Za-z0-9])/.test(text)) {
    return fail('SLIP_PDF_ENCRYPTED', 'Password-protected PDFs aren’t accepted. Upload an unlocked copy or a photo.');
  }
  if (ACTIVE_CONTENT.test(text)) {
    return fail('SLIP_PDF_ACTIVE', 'This PDF contains scripts, forms or attachments and can’t be accepted. Upload a photo of the slip instead.');
  }
  const pages = text.match(PAGE)?.length ?? 0;
  if (pages === 0) return fail('SLIP_INVALID', 'This PDF file is damaged. Upload a photo of the slip instead.');
  if (pages > SLIP_PDF_MAX_PAGES) return fail('SLIP_PDF_PAGES', `A slip should be at most ${SLIP_PDF_MAX_PAGES} pages`);
  return { ok: true, mime: 'application/pdf', ext: 'pdf' };
}

function mb(bytes: number) {
  return `${Math.round((bytes / 1024 / 1024) * 10) / 10} MB`;
}
