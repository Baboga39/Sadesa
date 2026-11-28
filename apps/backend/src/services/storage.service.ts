import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { Readable } from 'node:stream';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { env } from '../config/env.js';
import { BadRequestError, NotFoundError } from '../lib/errors.js';

export interface UploadFileInput {
  buffer: Buffer;
  storageKey: string;
  mimeType: string;
}

export interface StorageProvider {
  upload(input: UploadFileInput): Promise<void>;
  getStream(storageKey: string): Promise<Readable>;
  exists(storageKey: string): Promise<boolean>;
  delete(storageKey: string): Promise<void>;
  getPublicUrl(storageKey: string): string | null;
}

export function generateStorageKey(
  chemicalId: string,
  language: string,
  extension = 'pdf',
): string {
  const uuid = crypto.randomUUID();
  const safeExt = ['pdf', 'doc', 'docx'].includes(extension.toLowerCase())
    ? extension.toLowerCase()
    : 'pdf';
  return `msds/${chemicalId}/${language.toLowerCase()}/${uuid}.${safeExt}`;
}

export function computeSha256(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

class LocalStorageProvider implements StorageProvider {
  private readonly rootDir: string;

  constructor(rootDir: string) {
    this.rootDir = path.resolve(rootDir);
  }

  private resolveSafePath(storageKey: string): string {
    const normalized = storageKey.replace(/\\/g, '/').replace(/^\/+/, '');
    if (normalized.includes('..')) {
      throw new BadRequestError('Invalid storage key');
    }
    const targetPath = path.resolve(this.rootDir, normalized);
    if (!targetPath.startsWith(this.rootDir + path.sep) && targetPath !== this.rootDir) {
      throw new BadRequestError('Path traversal detected');
    }
    return targetPath;
  }

  async upload(input: UploadFileInput): Promise<void> {
    const targetPath = this.resolveSafePath(input.storageKey);
    await fsp.mkdir(path.dirname(targetPath), { recursive: true });
    await fsp.writeFile(targetPath, input.buffer);
  }

  async getStream(storageKey: string): Promise<Readable> {
    const targetPath = this.resolveSafePath(storageKey);
    const fileExists = await this.exists(storageKey);
    if (!fileExists) {
      throw new NotFoundError('Document file not found in storage');
    }
    return fs.createReadStream(targetPath);
  }

  async exists(storageKey: string): Promise<boolean> {
    const targetPath = this.resolveSafePath(storageKey);
    try {
      await fsp.access(targetPath, fs.constants.R_OK);
      return true;
    } catch {
      return false;
    }
  }

  async delete(storageKey: string): Promise<void> {
    const targetPath = this.resolveSafePath(storageKey);
    try {
      await fsp.unlink(targetPath);
    } catch (err: unknown) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw err;
      }
    }
  }

  getPublicUrl(): string | null {
    return null;
  }
}

class S3StorageProvider implements StorageProvider {
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor() {
    this.bucket = env.S3_BUCKET;
    this.client = new S3Client({
      region: env.S3_REGION || 'us-east-1',
      ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT, forcePathStyle: true } : {}),
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY_ID,
        secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      },
    });
  }

  async upload(input: UploadFileInput): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: input.storageKey,
        Body: input.buffer,
        ContentType: input.mimeType,
      }),
    );
  }

  async getStream(storageKey: string): Promise<Readable> {
    const response = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: storageKey,
      }),
    );
    if (!response.Body) {
      throw new NotFoundError('Document file not found in S3 storage');
    }
    return response.Body as Readable;
  }

  async exists(storageKey: string): Promise<boolean> {
    try {
      await this.client.send(
        new HeadObjectCommand({
          Bucket: this.bucket,
          Key: storageKey,
        }),
      );
      return true;
    } catch {
      return false;
    }
  }

  async delete(storageKey: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: storageKey,
      }),
    );
  }

  getPublicUrl(): string | null {
    return null;
  }
}

export const storageService: StorageProvider =
  env.STORAGE_PROVIDER === 's3'
    ? new S3StorageProvider()
    : new LocalStorageProvider(env.resolvedLocalStorageDir);
