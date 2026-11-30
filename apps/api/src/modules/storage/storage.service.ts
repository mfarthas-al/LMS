import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createReadStream, type ReadStream } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';

const KEY = /^[a-z0-9][a-z0-9/_.-]{0,200}$/;

/**
 * Private file storage for payment slips (and later lesson materials). Files are never served
 * directly — only through API routes that check access first.
 * Driver today: local disk (STORAGE_LOCAL_DIR, default ./uploads, git-ignored). Swap in an
 * S3-compatible driver (R2 / S3) for production; callers only use put / read / remove.
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly root: string;

  constructor(config: ConfigService) {
    this.root = resolve(config.get<string>('STORAGE_LOCAL_DIR') ?? 'uploads');
  }

  async put(key: string, data: Buffer): Promise<void> {
    const path = this.pathFor(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, data, { flag: 'wx' }); // never overwrite
  }

  read(key: string): ReadStream {
    return createReadStream(this.pathFor(key));
  }

  async remove(key: string): Promise<void> {
    await rm(this.pathFor(key), { force: true }).catch((err) =>
      this.logger.warn(`Could not delete ${key}: ${(err as Error).message}`),
    );
  }

  /** Keys are generated server-side, but are still checked so no path can escape the root. */
  private pathFor(key: string): string {
    if (!KEY.test(key) || key.includes('..')) throw new Error(`Invalid storage key: ${key}`);
    const path = resolve(this.root, key);
    if (!path.startsWith(this.root + sep)) throw new Error(`Invalid storage key: ${key}`);
    return path;
  }
}
