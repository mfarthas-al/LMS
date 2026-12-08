import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createReadStream } from 'node:fs';
import { access, mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import { Readable } from 'node:stream';
import { PrismaService } from '../../database/prisma.service';

const KEY = /^[a-z0-9][a-z0-9/_.-]{0,200}$/;

export type StorageDriver = 'local' | 'database';

/**
 * Private file storage for payment slips (and later lesson materials). Files are never served
 * directly — only through API routes that check access first.
 *
 * Drivers (STORAGE_DRIVER):
 *  - local:    disk under STORAGE_LOCAL_DIR (default ./uploads, git-ignored). Development.
 *  - database: bytes in the StoredFile table. For free hosting where the disk is wiped on
 *              every deploy (Render). Keys are the same, so files can later be copied to an
 *              S3-compatible bucket (R2) and the driver switched without touching callers.
 * Callers only use put / read / remove.
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly driver: StorageDriver;
  private readonly root: string;

  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    this.driver = config.get<StorageDriver>('STORAGE_DRIVER') ?? 'local';
    this.root = resolve(config.get<string>('STORAGE_LOCAL_DIR') ?? 'uploads');
  }

  /** Saves a new file. Never overwrites: an existing key is an error. */
  async put(key: string, data: Buffer): Promise<void> {
    checkKey(key);
    if (this.driver === 'database') {
      await this.prisma.storedFile.create({ data: { key, data, sizeBytes: data.length } });
      return;
    }
    const path = this.pathFor(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, data, { flag: 'wx' });
  }

  /** The file's contents. Throws NotFoundException if it is missing. */
  async read(key: string): Promise<Readable> {
    checkKey(key);
    if (this.driver === 'database') {
      const file = await this.prisma.storedFile.findUnique({ where: { key }, select: { data: true } });
      if (!file) throw fileMissing();
      return Readable.from([Buffer.from(file.data)]);
    }
    const path = this.pathFor(key);
    await access(path).catch(() => {
      throw fileMissing();
    });
    return createReadStream(path);
  }

  async remove(key: string): Promise<void> {
    checkKey(key);
    const done =
      this.driver === 'database'
        ? this.prisma.storedFile.deleteMany({ where: { key } })
        : rm(this.pathFor(key), { force: true });
    await Promise.resolve(done).catch((err: unknown) =>
      this.logger.warn(`Could not delete ${key}: ${(err as Error).message}`),
    );
  }

  /** Keys are generated server-side, but are still checked so no path can escape the root. */
  private pathFor(key: string): string {
    const path = resolve(this.root, key);
    if (!path.startsWith(this.root + sep)) throw new Error(`Invalid storage key: ${key}`);
    return path;
  }
}

function checkKey(key: string): void {
  if (!KEY.test(key) || key.includes('..')) throw new Error(`Invalid storage key: ${key}`);
}

function fileMissing(): NotFoundException {
  return new NotFoundException({ code: 'FILE_MISSING', message: 'The file could not be found' });
}
