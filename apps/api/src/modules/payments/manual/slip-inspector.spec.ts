import { deflateSync } from 'node:zlib';
import { SLIP_IMAGE_MAX_BYTES, SLIP_PDF_MAX_BYTES } from '@lms/shared';
import { inspectSlip } from './slip-inspector';

/** PNG header with the given dimensions (only the bytes the inspector reads). */
function png(w: number, h: number, padTo = 0): Buffer {
  const head = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(head, 0);
  head.writeUInt32BE(13, 8);
  head.write('IHDR', 12, 'latin1');
  head.writeUInt32BE(w, 16);
  head.writeUInt32BE(h, 20);
  return padTo > head.length ? Buffer.concat([head, Buffer.alloc(padTo - head.length)]) : head;
}

/** JPEG: SOI, an APP0 segment, then a baseline SOF0 frame header. */
function jpeg(w: number, h: number): Buffer {
  const app0 = Buffer.from([0xff, 0xe0, 0x00, 0x10, ...Buffer.from('JFIF\0'), 1, 1, 0, 0, 1, 0, 1, 0, 0]);
  const sof = Buffer.alloc(19);
  sof.writeUInt16BE(0xffc0, 0);
  sof.writeUInt16BE(17, 2);
  sof[4] = 8;
  sof.writeUInt16BE(h, 5);
  sof.writeUInt16BE(w, 7);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), app0, sof, Buffer.from([0xff, 0xd9])]);
}

function pdf(body: string, extra: Buffer[] = []): Buffer {
  return Buffer.concat([Buffer.from(`%PDF-1.7\n${body}\n`, 'latin1'), ...extra, Buffer.from('\ntrailer<<>>\n%%EOF', 'latin1')]);
}
const onePage = '1 0 obj<</Type /Catalog /Pages 2 0 R>>endobj 2 0 obj<</Type /Pages /Kids[3 0 R] /Count 1>>endobj 3 0 obj<</Type /Page /Parent 2 0 R>>endobj';
const stream = (content: string) =>
  Buffer.concat([Buffer.from('4 0 obj<</Filter /FlateDecode>>stream\n'), deflateSync(Buffer.from(content)), Buffer.from('\nendstream endobj')]);

describe('inspectSlip', () => {
  it('accepts normal photos and screenshots', () => {
    expect(inspectSlip(jpeg(1600, 1200))).toMatchObject({ ok: true, mime: 'image/jpeg' });
    expect(inspectSlip(png(1080, 2400))).toMatchObject({ ok: true, mime: 'image/png' });
  });

  it('rejects files that only pretend to be images or PDFs', () => {
    expect(inspectSlip(Buffer.from('<html><script>alert(1)</script>'))).toMatchObject({ ok: false, code: 'SLIP_TYPE' });
    expect(inspectSlip(Buffer.from('MZ\x90\x00 an exe'))).toMatchObject({ ok: false, code: 'SLIP_TYPE' });
  });

  it('rejects oversized and "image bomb" images', () => {
    expect(inspectSlip(png(100, 100, SLIP_IMAGE_MAX_BYTES + 1))).toMatchObject({ ok: false, code: 'SLIP_TOO_LARGE' });
    expect(inspectSlip(png(50_000, 50_000))).toMatchObject({ ok: false, code: 'SLIP_IMAGE_TOO_BIG' });
    expect(inspectSlip(jpeg(65_000, 65_000))).toMatchObject({ ok: false, code: 'SLIP_IMAGE_TOO_BIG' });
    expect(inspectSlip(png(0, 0))).toMatchObject({ ok: false, code: 'SLIP_INVALID' });
  });

  it('accepts a plain one-page PDF, including compressed content', () => {
    expect(inspectSlip(pdf(onePage))).toMatchObject({ ok: true, mime: 'application/pdf' });
    expect(inspectSlip(pdf(onePage, [stream('BT /F1 12 Tf (Rs. 2500 paid) Tj ET')]))).toMatchObject({ ok: true });
  });

  it.each([
    ['JavaScript', '/OpenAction << /S /JavaScript /JS (app.alert(1)) >>'],
    ['launch action', '/OpenAction << /S /Launch /F (cmd.exe) >>'],
    ['embedded file', '/Names << /EmbeddedFiles 5 0 R >>'],
    ['form submission', '/A << /S /SubmitForm /F (https://evil.example) >>'],
    ['XFA', '/XFA 6 0 R'],
    ['hex-escaped name', '/OpenAction << /S /J#61vaScript /JS (x) >>'],
  ])('rejects a PDF with %s', (_, active) => {
    expect(inspectSlip(pdf(`${onePage} 9 0 obj<<${active}>>endobj`))).toMatchObject({ ok: false, code: 'SLIP_PDF_ACTIVE' });
  });

  it('allows an empty form dictionary (added by many PDF generators)', () => {
    expect(inspectSlip(pdf(`${onePage} 8 0 obj<</AcroForm << /Fields [] >>>>endobj`))).toMatchObject({ ok: true });
  });

  it('finds active content hidden inside a compressed stream', () => {
    expect(inspectSlip(pdf(onePage, [stream('<< /S /JavaScript /JS (app.alert(1)) >>')]))).toMatchObject({
      ok: false,
      code: 'SLIP_PDF_ACTIVE',
    });
  });

  it('rejects encrypted, page-less, too-long and oversized PDFs', () => {
    expect(inspectSlip(pdf(`${onePage} /Encrypt 7 0 R`))).toMatchObject({ ok: false, code: 'SLIP_PDF_ENCRYPTED' });
    expect(inspectSlip(pdf('1 0 obj<<>>endobj'))).toMatchObject({ ok: false, code: 'SLIP_INVALID' });
    const pages = Array.from({ length: 6 }, (_, i) => `${10 + i} 0 obj<</Type /Page>>endobj`).join(' ');
    expect(inspectSlip(pdf(pages))).toMatchObject({ ok: false, code: 'SLIP_PDF_PAGES' });
    expect(inspectSlip(pdf(onePage, [Buffer.alloc(SLIP_PDF_MAX_BYTES)]))).toMatchObject({ ok: false, code: 'SLIP_TOO_LARGE' });
  });

  it('rejects a decompression bomb', () => {
    const bomb = Buffer.concat([
      Buffer.from('4 0 obj<</Filter /FlateDecode>>stream\n'),
      deflateSync(Buffer.alloc(40 * 1024 * 1024)), // 40 MB of zeros → ~40 KB compressed
      Buffer.from('\nendstream endobj'),
    ]);
    expect(inspectSlip(pdf(onePage, [bomb]))).toMatchObject({ ok: false, code: 'SLIP_PDF_COMPLEX' });
  });
});
