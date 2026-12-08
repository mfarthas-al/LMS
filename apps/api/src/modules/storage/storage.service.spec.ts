import { NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { PrismaService } from '../../database/prisma.service';
import { StorageService } from './storage.service';

function setup() {
  const rows = new Map<string, { data: Uint8Array; sizeBytes: number }>();
  const prisma = {
    storedFile: {
      create: jest.fn(async ({ data }: { data: { key: string; data: Buffer; sizeBytes: number } }) => {
        if (rows.has(data.key)) throw new Error('Unique constraint failed');
        rows.set(data.key, { data: new Uint8Array(data.data), sizeBytes: data.sizeBytes });
      }),
      findUnique: jest.fn(async ({ where }: { where: { key: string } }) => rows.get(where.key) ?? null),
      deleteMany: jest.fn(async ({ where }: { where: { key: string } }) => ({ count: rows.delete(where.key) ? 1 : 0 })),
    },
  };
  const config = { get: (k: string) => (k === 'STORAGE_DRIVER' ? 'database' : undefined) };
  const storage = new StorageService(config as unknown as ConfigService, prisma as unknown as PrismaService);
  return { storage, rows };
}

async function text(stream: NodeJS.ReadableStream): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const c of stream) chunks.push(Buffer.from(c as Buffer));
  return Buffer.concat(chunks).toString();
}

describe('StorageService (database driver)', () => {
  const key = 'slips/user1/abc.png';

  it('stores, reads back and removes a file', async () => {
    const { storage, rows } = setup();
    await storage.put(key, Buffer.from('hello'));
    expect(rows.get(key)?.sizeBytes).toBe(5);
    expect(await text(await storage.read(key))).toBe('hello');
    await storage.remove(key);
    expect(rows.has(key)).toBe(false);
  });

  it('never overwrites an existing key', async () => {
    const { storage } = setup();
    await storage.put(key, Buffer.from('a'));
    await expect(storage.put(key, Buffer.from('b'))).rejects.toThrow();
  });

  it('reports a missing file as not found', async () => {
    const { storage } = setup();
    await expect(storage.read(key)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects keys that could escape the storage root', async () => {
    const { storage } = setup();
    await expect(storage.put('../etc/passwd', Buffer.from('x'))).rejects.toThrow('Invalid storage key');
    await expect(storage.read('slips/../../x')).rejects.toThrow('Invalid storage key');
  });
});
