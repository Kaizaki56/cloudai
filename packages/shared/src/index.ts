/**
 * CloudMind AI - Shared Types, Interfaces and Utility Functions
 * Shared across Web, Mobile, and Firebase Functions
 */

export type UserRole = 'user' | 'admin';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string | null;
  createdAt: number;
  storageUsed: number; // in bytes
  storageQuota: number; // in bytes (e.g. 5GB default)
  role: UserRole;
}

export type FileCategory = 'image' | 'video' | 'audio' | 'pdf' | 'document' | 'spreadsheet' | 'presentation' | 'archive' | 'code' | 'other';

export interface FileItem {
  id: string;
  name: string;
  originalName: string;
  storagePath: string;
  downloadUrl?: string;
  storageProvider?: 'firebase' | 'supabase';
  mimeType: string;
  category: FileCategory;
  size: number; // in bytes
  ownerId: string;
  ownerEmail?: string;
  folderId: string | null; // null for root directory
  isStarred: boolean;
  isDeleted: boolean;
  deletedAt?: number | null;
  createdAt: number;
  updatedAt: number;
  sharedWith?: string[]; // user IDs with direct access
  aiSummary?: string;
  aiTags?: string[];
  isAiIndexed?: boolean;
}

export interface FolderItem {
  id: string;
  name: string;
  ownerId: string;
  parentFolderId: string | null;
  isDeleted: boolean;
  deletedAt?: number | null;
  createdAt: number;
  updatedAt: number;
}

export type SharePermission = 'viewer' | 'editor';

export interface ShareItem {
  id: string;
  fileId: string;
  fileName: string;
  fileMimeType: string;
  fileSize: number;
  ownerId: string;
  ownerEmail: string;
  sharedWithId: string;
  sharedWithEmail: string;
  permission: SharePermission;
  expiresAt?: number | null; // timestamp or null
  createdAt: number;
}

export type NotificationType = 'share' | 'upload' | 'storage_warning' | 'permission_change' | 'system';

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  read: boolean;
  type: NotificationType;
  fileId?: string;
  createdAt: number;
}

export interface AiHistoryItem {
  id: string;
  userId: string;
  fileId?: string;
  fileName?: string;
  prompt: string;
  response: string;
  createdAt: number;
}

export interface ActivityLogItem {
  id: string;
  userId: string;
  userEmail: string;
  action: 'upload' | 'download' | 'delete' | 'restore' | 'rename' | 'share' | 'unshare' | 'ai_query';
  fileId?: string;
  fileName?: string;
  createdAt: number;
}

// 5 Gigabytes default storage quota
export const DEFAULT_STORAGE_QUOTA = 5 * 1024 * 1024 * 1024;

// 100 Megabytes max upload limit per file by default
export const MAX_FILE_SIZE_BYTES = 100 * 1024 * 1024;

/**
 * Format bytes into human-readable string (e.g. 1.25 MB)
 */
export function formatBytes(bytes: number, decimals: number = 2): string {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const safeI = Math.min(i, sizes.length - 1);
  return `${parseFloat((bytes / Math.pow(k, safeI)).toFixed(dm))} ${sizes[safeI]}`;
}

/**
 * Calculate storage metrics, human-readable percentage, and visual progress bar width
 */
export function getStorageUsage(usedBytes: number, quotaBytes: number = DEFAULT_STORAGE_QUOTA) {
  const safeQuota = quotaBytes > 0 ? quotaBytes : DEFAULT_STORAGE_QUOTA;
  const safeUsed = Math.max(0, usedBytes || 0);
  const rawPercentage = (safeUsed / safeQuota) * 100;

  let displayPercentage: string;
  if (safeUsed === 0) {
    displayPercentage = '0%';
  } else if (rawPercentage < 0.1) {
    displayPercentage = '< 0.1%';
  } else if (rawPercentage < 10) {
    displayPercentage = `${rawPercentage.toFixed(1)}%`;
  } else {
    displayPercentage = `${Math.min(100, Math.round(rawPercentage))}%`;
  }

  // Visual bar width in %: guaranteed minimum 1.5% when files exist so progress is visibly rendered
  const visualPercentage = safeUsed === 0 ? 0 : Math.min(100, Math.max(1.5, rawPercentage));
  const numericPercentage = Math.min(100, rawPercentage);

  return {
    rawPercentage,
    numericPercentage,
    displayPercentage,
    visualPercentage,
    used: safeUsed,
    quota: safeQuota,
    remaining: Math.max(0, safeQuota - safeUsed),
  };
}

export const IMAGE_EXTENSIONS = [
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'ico', 'avif', 'heic', 'heif', 'tif', 'tiff', 'jfif', 'apng'
];

export function isImageFile(file: { category?: string; mimeType?: string; name?: string }): boolean {
  if (file.category === 'image') return true;
  if ((file.mimeType || '').toLowerCase().startsWith('image/')) return true;
  const ext = file.name ? file.name.split('.').pop()?.toLowerCase() : '';
  return Boolean(ext && IMAGE_EXTENSIONS.includes(ext));
}

/**
 * Categorize MIME type into standard category
 */
export function getFileCategory(mimeType: string, filename?: string): FileCategory {
  const mime = (mimeType || '').toLowerCase();
  const ext = filename ? filename.split('.').pop()?.toLowerCase() : '';

  if (mime.startsWith('image/') || (ext && IMAGE_EXTENSIONS.includes(ext))) return 'image';
  if (mime.startsWith('video/') || (ext && ['mp4', 'mov', 'avi', 'mkv', 'webm', 'm4v'].includes(ext))) return 'video';
  if (mime.startsWith('audio/') || (ext && ['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac'].includes(ext))) return 'audio';
  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf';

  if (
    mime.includes('word') ||
    mime.includes('officedocument.wordprocessingml') ||
    ext === 'doc' ||
    ext === 'docx' ||
    ext === 'txt' ||
    mime === 'text/plain'
  ) {
    return 'document';
  }

  if (
    mime.includes('excel') ||
    mime.includes('officedocument.spreadsheetml') ||
    ext === 'xls' ||
    ext === 'xlsx' ||
    ext === 'csv'
  ) {
    return 'spreadsheet';
  }

  if (
    mime.includes('powerpoint') ||
    mime.includes('officedocument.presentationml') ||
    ext === 'ppt' ||
    ext === 'pptx'
  ) {
    return 'presentation';
  }

  if (
    mime.includes('zip') ||
    mime.includes('compressed') ||
    mime.includes('tar') ||
    mime.includes('rar') ||
    mime.includes('7z') ||
    ['zip', 'rar', 'tar', 'gz', '7z'].includes(ext || '')
  ) {
    return 'archive';
  }

  if (
    ['json', 'js', 'ts', 'jsx', 'tsx', 'html', 'css', 'py', 'java', 'cpp', 'c', 'cs', 'php', 'rb', 'go', 'rs', 'sh'].includes(ext || '') ||
    mime.includes('json') ||
    mime.includes('javascript')
  ) {
    return 'code';
  }

  return 'other';
}

/**
 * Format timestamp into relative date or readable string
 */
export function formatDate(timestamp: number): string {
  if (!timestamp) return '-';
  const date = new Date(timestamp);
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
