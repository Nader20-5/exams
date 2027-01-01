import fs from 'node:fs/promises';
import path from 'node:path';
import { Redis } from '@upstash/redis';
import { buildSeedExams, SEED_EXAM_ID } from './seed';
import type { Exam, StorageStatus, Submission } from './types';

const EXAMS_HASH_KEY = 'exams:v1';
const SEED_FLAG_KEY = 'meta:seeded:v1';
const SEEDED_IDS_KEY = 'meta:seeded-ids:v1';
const submissionsHashKey = (examId: string) => `submissions:v1:${examId}`;

const LOCAL_DATA_DIR = path.join(process.cwd(), '.data');
const LOCAL_STORE_PATH = path.join(LOCAL_DATA_DIR, 'store.json');

interface LocalStoreShape {
  seeded: boolean;
  seededIds?: string[];
  exams: Record<string, Exam>;
  submissions: Record<string, Record<string, Submission>>;
}

export class StorageConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StorageConfigError';
  }
}

let cachedRedis: Redis | null | undefined;
let redisSeedVerified = false;
let localWriteQueue: Promise<void> = Promise.resolve();

function getRedisCredentials(): { url: string; token: string } | null {
  const kvUrl = process.env.KV_REST_API_URL?.trim();
  const kvToken = process.env.KV_REST_API_TOKEN?.trim();
  if (kvUrl && kvToken) {
    return { url: kvUrl, token: kvToken };
  }

  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (upstashUrl && upstashToken) {
    return { url: upstashUrl, token: upstashToken };
  }

  return null;
}

function getRedis(): Redis | null {
  if (cachedRedis !== undefined) return cachedRedis;
  const creds = getRedisCredentials();
  cachedRedis = creds ? new Redis({ url: creds.url, token: creds.token }) : null;
  return cachedRedis;
}

export function getStorageStatus(): StorageStatus {
  if (getRedisCredentials()) {
    return { mode: 'redis', writable: true };
  }
  if (process.env.VERCEL === '1') {
    return {
      mode: 'vercel-unconfigured',
      writable: false,
      warning:
        'لم يتم ربط وحدة تخزين على Vercel بعد. افتح لوحة Vercel ← Storage / Marketplace ← أضف Upstash Redis، ثم أعد النشر (Redeploy) لحفظ الأسئلة والنتائج بشكل دائم.',
    };
  }
  return {
    mode: 'local-file',
    writable: true,
    warning:
      'يتم الحفظ محلياً في الملف .data/store.json أثناء التطوير. عند الرفع على Vercel، أضف Upstash Redis من لوحة Vercel للحفظ الدائم.',
  };
}

function parseRecord<T>(raw: unknown): T | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }
  return raw as T;
}

async function ensureRedisSeeded(redis: Redis): Promise<void> {
  if (redisSeedVerified) return;

  const seeds = buildSeedExams();
  const [legacyFlag, rawSeededIds] = await Promise.all([
    redis.get<string | number>(SEED_FLAG_KEY),
    redis.smembers<string[]>(SEEDED_IDS_KEY),
  ]);

  const seededSet = new Set<string>(Array.isArray(rawSeededIds) ? rawSeededIds : []);
  if (legacyFlag) {
    // Respect earlier deployments where the original exam may have been edited/deleted intentionally
    seededSet.add(SEED_EXAM_ID);
  }

  const missing = seeds.filter((exam) => !seededSet.has(exam.id));
  if (missing.length > 0) {
    const existingIds = new Set<string>((await redis.hkeys(EXAMS_HASH_KEY)) ?? []);
    const toInsert: Record<string, Exam> = {};
    for (const exam of missing) {
      if (!existingIds.has(exam.id)) {
        toInsert[exam.id] = exam;
      }
      seededSet.add(exam.id);
    }

    if (Object.keys(toInsert).length > 0) {
      await redis.hset(EXAMS_HASH_KEY, toInsert);
    }
    const allIds = Array.from(seededSet);
    if (allIds.length > 0) {
      await redis.sadd(SEEDED_IDS_KEY, allIds[0], ...allIds.slice(1));
    }
    if (!legacyFlag) {
      await redis.set(SEED_FLAG_KEY, '1');
    }
  }

  redisSeedVerified = true;
}

function mergeLocalSeeds(store: LocalStoreShape): boolean {
  const seeds = buildSeedExams();
  const seededSet = new Set<string>(store.seededIds ?? []);
  if (store.seeded) {
    seededSet.add(SEED_EXAM_ID);
  }

  let changed = false;
  for (const exam of seeds) {
    if (!seededSet.has(exam.id)) {
      if (!store.exams[exam.id]) {
        store.exams[exam.id] = exam;
      }
      seededSet.add(exam.id);
      changed = true;
    }
  }

  if (changed || !store.seededIds) {
    store.seeded = true;
    store.seededIds = Array.from(seededSet);
    return true;
  }
  return false;
}

async function readLocalStore(): Promise<LocalStoreShape> {
  try {
    const content = await fs.readFile(LOCAL_STORE_PATH, 'utf8');
    const parsed = JSON.parse(content) as LocalStoreShape;
    if (parsed && typeof parsed === 'object' && parsed.exams && parsed.submissions) {
      if (mergeLocalSeeds(parsed)) {
        await writeLocalStore(parsed);
      }
      return parsed;
    }
  } catch (err: unknown) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code && code !== 'ENOENT') {
      throw err;
    }
  }

  const seeds = buildSeedExams();
  const initial: LocalStoreShape = {
    seeded: true,
    seededIds: seeds.map((e) => e.id),
    exams: Object.fromEntries(seeds.map((e) => [e.id, e])),
    submissions: {},
  };
  await writeLocalStore(initial);
  return initial;
}

async function writeLocalStore(data: LocalStoreShape): Promise<void> {
  await fs.mkdir(LOCAL_DATA_DIR, { recursive: true });
  const tempPath = `${LOCAL_STORE_PATH}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(data, null, 2), 'utf8');
  await fs.rename(tempPath, LOCAL_STORE_PATH);
}

function mutateLocalStore<T>(fn: (store: LocalStoreShape) => T | Promise<T>): Promise<T> {
  const run = localWriteQueue.then(async () => {
    const store = await readLocalStore();
    const result = await fn(store);
    await writeLocalStore(store);
    return result;
  });
  localWriteQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

function assertWritable(): void {
  const status = getStorageStatus();
  if (!status.writable) {
    throw new StorageConfigError(status.warning ?? 'التخزين غير مُعد بعد على السيرفر.');
  }
}

export async function listExams(): Promise<Exam[]> {
  const redis = getRedis();
  if (redis) {
    await ensureRedisSeeded(redis);
    const map = await redis.hgetall<Record<string, unknown>>(EXAMS_HASH_KEY);
    if (!map) return [];
    return Object.values(map)
      .map((val) => parseRecord<Exam>(val))
      .filter((e): e is Exam => e !== null)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  if (process.env.VERCEL === '1') {
    return buildSeedExams().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  const store = await readLocalStore();
  return Object.values(store.exams).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getExamById(id: string): Promise<Exam | null> {
  const redis = getRedis();
  if (redis) {
    await ensureRedisSeeded(redis);
    const raw = await redis.hget(EXAMS_HASH_KEY, id);
    return parseRecord<Exam>(raw);
  }

  if (process.env.VERCEL === '1') {
    return buildSeedExams().find((e) => e.id === id) ?? null;
  }

  const store = await readLocalStore();
  return store.exams[id] ?? null;
}

export async function getExamBySlug(slug: string): Promise<Exam | null> {
  const exams = await listExams();
  return exams.find((exam) => exam.slug === slug || exam.id === slug) ?? null;
}

export async function saveExam(exam: Exam): Promise<Exam> {
  assertWritable();
  const redis = getRedis();
  if (redis) {
    await ensureRedisSeeded(redis);
    await redis.hset(EXAMS_HASH_KEY, { [exam.id]: exam });
    return exam;
  }

  return mutateLocalStore((store) => {
    store.exams[exam.id] = exam;
    return exam;
  });
}

export async function deleteExamById(id: string): Promise<boolean> {
  assertWritable();
  const redis = getRedis();
  if (redis) {
    await ensureRedisSeeded(redis);
    const removed = await redis.hdel(EXAMS_HASH_KEY, id);
    await redis.del(submissionsHashKey(id));
    return removed > 0;
  }

  return mutateLocalStore((store) => {
    if (!store.exams[id]) return false;
    delete store.exams[id];
    delete store.submissions[id];
    return true;
  });
}

export async function listSubmissions(examId: string): Promise<Submission[]> {
  const redis = getRedis();
  if (redis) {
    const map = await redis.hgetall<Record<string, unknown>>(submissionsHashKey(examId));
    if (!map) return [];
    return Object.values(map)
      .map((val) => parseRecord<Submission>(val))
      .filter((s): s is Submission => s !== null)
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  }

  if (process.env.VERCEL === '1') {
    return [];
  }

  const store = await readLocalStore();
  const map = store.submissions[examId] ?? {};
  return Object.values(map).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
}

export async function addSubmission(submission: Submission): Promise<Submission> {
  assertWritable();
  const redis = getRedis();
  if (redis) {
    await redis.hset(submissionsHashKey(submission.examId), {
      [submission.id]: submission,
    });
    return submission;
  }

  return mutateLocalStore((store) => {
    if (!store.submissions[submission.examId]) {
      store.submissions[submission.examId] = {};
    }
    store.submissions[submission.examId][submission.id] = submission;
    return submission;
  });
}

export async function deleteSubmission(examId: string, submissionId: string): Promise<boolean> {
  assertWritable();
  const redis = getRedis();
  if (redis) {
    const removed = await redis.hdel(submissionsHashKey(examId), submissionId);
    return removed > 0;
  }

  return mutateLocalStore((store) => {
    const bucket = store.submissions[examId];
    if (!bucket || !bucket[submissionId]) return false;
    delete bucket[submissionId];
    return true;
  });
}

export async function clearSubmissions(examId: string): Promise<void> {
  assertWritable();
  const redis = getRedis();
  if (redis) {
    await redis.del(submissionsHashKey(examId));
    return;
  }

  await mutateLocalStore((store) => {
    delete store.submissions[examId];
  });
}
