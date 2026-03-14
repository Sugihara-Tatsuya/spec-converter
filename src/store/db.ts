import Dexie, { type EntityTable } from 'dexie';
import type { ConversionResult, Job, AuditEntry, AppSettings, UserProfile } from '../types/schema';

interface UploadedFile {
  id: string;
  job_id: string;
  filename: string;
  data: ArrayBuffer;
  created_at: string;
}

const db = new Dexie('SpecConverterDB') as Dexie & {
  jobs: EntityTable<Job, 'id'>;
  results: EntityTable<ConversionResult, 'id'>;
  uploadedFiles: EntityTable<UploadedFile, 'id'>;
  auditLogs: EntityTable<AuditEntry, 'id'>;
  settings: EntityTable<AppSettings & { id: string }, 'id'>;
  userProfile: EntityTable<UserProfile & { _key: string }, '_key'>;
};

db.version(1).stores({
  jobs: 'id, status, created_at',
  results: 'id, job_id, status, source_file, created_at',
  uploadedFiles: 'id, job_id, filename',
  auditLogs: 'id, timestamp, user_id, action',
  settings: 'id',
  userProfile: '_key',
});

export { db };
export type { UploadedFile };

export const DEFAULT_SETTINGS: AppSettings = {
  api_key: '',
  ai_model: 'claude-sonnet-4-20250514',
  confidence_threshold: 0.8,
  concurrent_limit: 10,
  retention_days_pdf: 90,
  retention_days_json: 180,
  retention_days_log: 365,
  notification_email: '',
};

export async function getSettings(): Promise<AppSettings> {
  const stored = await db.settings.get('default');
  if (stored) {
    const { id: _, ...settings } = stored;
    return settings;
  }
  return DEFAULT_SETTINGS;
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await db.settings.put({ id: 'default', ...settings });
}

export async function getUserProfile(): Promise<UserProfile> {
  const stored = await db.userProfile.get('current');
  if (stored) {
    const { _key: _, ...profile } = stored;
    return profile;
  }
  const defaultProfile: UserProfile = { id: 'user_001', name: '管理者', role: 'admin' };
  await db.userProfile.put({ _key: 'current', ...defaultProfile });
  return defaultProfile;
}

export async function saveUserProfile(profile: UserProfile): Promise<void> {
  await db.userProfile.put({ _key: 'current', ...profile });
}

export async function getFileData(fileId: string): Promise<ArrayBuffer | undefined> {
  const file = await db.uploadedFiles.get(fileId);
  return file?.data;
}
