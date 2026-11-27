import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { CommunityPost } from '../../src/domain/types.ts';
import { computeOwnerHash, resolveConfinedPath, sanitizeUntrustedText } from '../security.ts';

interface StoredPostRecord extends CommunityPost {
  ownerHash: string | null;
  reporters: string[];
}

function getStoreFile(): { dataDir: string; storeFile: string } {
  const customDir = process.env.CLEARAIR_DATA_DIR?.trim();
  const dataDir = customDir ? path.resolve(customDir) : path.resolve(process.cwd(), '.data');
  const storeFile = resolveConfinedPath(dataDir, 'community_posts.json');
  return { dataDir, storeFile };
}

const SEED_POSTS: StoredPostRecord[] = [
  {
    id: 'seed-edu-1',
    title: 'How to read PM2.5 vs. AQI categories before morning school runs',
    category: 'educational_resource',
    areaLabel: 'ClearAir Community Guide',
    body: 'AQI scales differ by country: a 90 reading under India CPCB is Satisfactory, while US EPA 2024 thresholds classify PM2.5 above 35.4 µg/m³ as Unhealthy for Sensitive Groups. Always check the raw µg/m³ concentration alongside the local standard.',
    verificationStatus: 'unverified_community',
    sourceLabel: 'Community Educational Guide (Non-Agency)',
    createdAt: '2026-11-20T09:00:00.000Z',
    reportCount: 0,
    isHidden: false,
    ownerHash: null,
    reporters: [],
  },
  {
    id: 'seed-camp-2',
    title: 'No-idling pickup lane pledge near local schools',
    category: 'clean_air_initiative',
    areaLabel: 'Neighborhood Mobility Group',
    body: 'Parents and carpool coordinators can cut immediate curb-side exhaust plumes by turning off engines while waiting more than 30 seconds during afternoon pickup.',
    verificationStatus: 'unverified_community',
    sourceLabel: 'User-Submitted Community Initiative',
    createdAt: '2026-11-24T14:30:00.000Z',
    reportCount: 0,
    isHidden: false,
    ownerHash: null,
    reporters: [],
  },
];

// Serialize file mutations in-process to prevent read-modify-write race conditions
let writeQueue: Promise<unknown> = Promise.resolve();

function withWriteLock<T>(task: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(task, task);
  writeQueue = next.catch(() => undefined);
  return next;
}

async function readStore(): Promise<StoredPostRecord[]> {
  const { storeFile } = getStoreFile();
  try {
    const raw = await fs.readFile(storeFile, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as StoredPostRecord[];
    }
    return [...SEED_POSTS];
  } catch {
    return [...SEED_POSTS];
  }
}

async function writeStore(records: StoredPostRecord[]): Promise<void> {
  const { dataDir, storeFile } = getStoreFile();
  await fs.mkdir(dataDir, { recursive: true });
  const tempFile = resolveConfinedPath(
    dataDir,
    `community_posts.${crypto.randomBytes(6).toString('hex')}.tmp`
  );
  await fs.writeFile(tempFile, JSON.stringify(records, null, 2), 'utf8');
  await fs.rename(tempFile, storeFile);
}

export async function listCommunityPosts(sessionId: string | null): Promise<CommunityPost[]> {
  const records = await readStore();
  return records
    .filter((r) => !r.isHidden)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((r) => ({
      id: r.id,
      title: r.title,
      category: r.category,
      areaLabel: r.areaLabel,
      body: r.body,
      verificationStatus: r.verificationStatus,
      sourceLabel: r.sourceLabel,
      createdAt: r.createdAt,
      reportCount: r.reportCount,
      isHidden: r.isHidden,
      isOwner: Boolean(sessionId && r.ownerHash && r.ownerHash === computeOwnerHash(sessionId, r.id)),
    }));
}

export async function createCommunityPost(
  input: {
    title: string;
    category: CommunityPost['category'];
    areaLabel: string;
    body: string;
  },
  sessionId: string
): Promise<CommunityPost> {
  return withWriteLock(async () => {
    const records = await readStore();
    const id = `post-${crypto.randomUUID()}`;
    const cleanTitle = sanitizeUntrustedText(input.title, 100);
    const cleanArea = sanitizeUntrustedText(input.areaLabel, 60);
    const cleanBody = sanitizeUntrustedText(input.body, 600);

    const isDuplicate = records
      .slice(-10)
      .some(
        (r) =>
          r.title.toLowerCase() === cleanTitle.toLowerCase() &&
          r.body.toLowerCase() === cleanBody.toLowerCase()
      );
    if (isDuplicate) {
      throw new Error('DUPLICATE_POST');
    }

    const record: StoredPostRecord = {
      id,
      title: cleanTitle,
      category: input.category,
      areaLabel: cleanArea,
      body: cleanBody,
      verificationStatus: 'unverified_community',
      sourceLabel: 'User-Submitted Observation (Unverified)',
      createdAt: new Date().toISOString(),
      reportCount: 0,
      isHidden: false,
      ownerHash: computeOwnerHash(sessionId, id),
      reporters: [],
    };

    records.push(record);
    await writeStore(records.slice(-100));

    return {
      id: record.id,
      title: record.title,
      category: record.category,
      areaLabel: record.areaLabel,
      body: record.body,
      verificationStatus: record.verificationStatus,
      sourceLabel: record.sourceLabel,
      createdAt: record.createdAt,
      reportCount: record.reportCount,
      isHidden: record.isHidden,
      isOwner: true,
    };
  });
}

export async function reportCommunityPost(
  postId: string,
  sessionId: string
): Promise<{ reportCount: number; hidden: boolean } | null> {
  return withWriteLock(async () => {
    const records = await readStore();
    const target = records.find((r) => r.id === postId);
    if (!target) return null;

    const reporterKey = computeOwnerHash(sessionId, `report:${postId}`);
    if (!target.reporters.includes(reporterKey)) {
      target.reporters.push(reporterKey);
      target.reportCount += 1;
      if (target.reportCount >= 3) {
        target.isHidden = true;
      }
      await writeStore(records);
    }
    return { reportCount: target.reportCount, hidden: target.isHidden };
  });
}

export async function deleteCommunityPost(
  postId: string,
  sessionId: string
): Promise<'deleted' | 'forbidden' | 'not_found'> {
  return withWriteLock(async () => {
    const records = await readStore();
    const index = records.findIndex((r) => r.id === postId);
    if (index === -1) return 'not_found';

    const record = records[index];
    if (!record.ownerHash || record.ownerHash !== computeOwnerHash(sessionId, postId)) {
      return 'forbidden';
    }
    records.splice(index, 1);
    await writeStore(records);
    return 'deleted';
  });
}
