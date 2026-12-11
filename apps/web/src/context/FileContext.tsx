import React, { createContext, useCallback, useContext, useState, useEffect, useMemo, useRef } from 'react';
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  doc,
  increment,
  getDoc,
  getDocs,
  arrayUnion,
  limit
} from 'firebase/firestore';
import { ref, deleteObject, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { db, isFirebaseConfigured, storage } from '@/lib/firebase';
import { getSupabaseClient, isSupabaseConfigured, SUPABASE_STORAGE_BUCKET } from '@/lib/supabase';
import { invokeStorageFunction } from '@/lib/storageFunctions';
import { useAuth } from './AuthContext';
import { useNotifications } from './NotificationContext';
import {
  FileItem,
  FolderItem,
  ShareItem,
  FileCategory,
  MAX_FILE_SIZE_BYTES,
  getFileCategory
} from '@cloudmind/shared';

export interface InAppNotification {
  id: string;
  title: string;
  message: string;
  type: 'share' | 'upload' | 'system';
  read: boolean;
  fileId?: string;
  fileName?: string;
  senderEmail?: string;
  permission?: 'viewer' | 'editor';
  createdAt: number;
}

const tryPlayNotificationTone = () => {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Ignore audio policy or autoplay restrictions
  }
};

interface UploadTaskProgress {
  id: string;
  fileName: string;
  progress: number;
  status: 'uploading' | 'completed' | 'error';
  error?: string;
}

interface FileContextType {
  files: FileItem[];
  folders: FolderItem[];
  sharedFiles: ShareItem[];
  currentFolderId: string | null;
  setCurrentFolderId: (id: string | null) => void;
  activeUploads: UploadTaskProgress[];
  loading: boolean;
  uploadFiles: (files: FileList | File[], folderId?: string | null) => Promise<number>;
  getFileDownloadUrl: (file: FileItem, inline?: boolean) => Promise<string | undefined>;
  createFolder: (name: string, parentFolderId?: string | null) => Promise<void>;
  renameFile: (fileId: string, newName: string) => Promise<void>;
  renameFolder: (folderId: string, newName: string) => Promise<void>;
  trashFolder: (folderId: string) => Promise<void>;
  restoreFolder: (folderId: string) => Promise<void>;
  deleteFolderPermanently: (folderId: string) => Promise<void>;
  moveFile: (fileId: string, targetFolderId: string | null) => Promise<void>;
  toggleStar: (fileId: string, currentStarred: boolean) => Promise<void>;
  trashFile: (fileId: string) => Promise<void>;
  restoreFile: (fileId: string) => Promise<void>;
  deleteFilePermanently: (fileId: string) => Promise<void>;
  shareFile: (fileId: string, targetEmail: string, permission: 'viewer' | 'editor') => Promise<void>;
  selectedFileForPreview: FileItem | null;
  setSelectedFileForPreview: (file: FileItem | null) => void;
  selectedFileForAI: FileItem | null;
  setSelectedFileForAI: (file: FileItem | null) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedCategory: FileCategory | 'all';
  setSelectedCategory: (cat: FileCategory | 'all') => void;
  inAppNotifications: InAppNotification[];
  unreadNotificationsCount: number;
  markNotificationAsRead: (id: string) => Promise<void>;
  markAllNotificationsAsRead: () => Promise<void>;
  clearNotification: (id: string) => Promise<void>;
  openSharedFile: (fileId: string) => Promise<void>;
}

const FileContext = createContext<FileContextType | undefined>(undefined);

// Initial fallback mock data for testing UI before Firebase credentials are bound
const initialMockFiles: FileItem[] = [
  {
    id: 'mock-file-1',
    name: 'CloudMind_Product_Roadmap_2026.pdf',
    originalName: 'CloudMind_Product_Roadmap_2026.pdf',
    storagePath: 'demo/roadmap.pdf',
    downloadUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
    mimeType: 'application/pdf',
    category: 'pdf',
    size: 2450000,
    ownerId: 'demo-user-123',
    ownerEmail: 'demo@cloudmind.ai',
    folderId: null,
    isStarred: true,
    isDeleted: false,
    createdAt: Date.now() - 3600000 * 4,
    updatedAt: Date.now() - 3600000 * 4,
    aiSummary: 'Strategic roadmap for CloudMind AI covering multi-cloud resilience, on-device neural search, and enterprise sharing features.',
    aiTags: ['strategy', 'roadmap', 'ai', 'milestones']
  },
  {
    id: 'mock-file-2',
    name: 'Q3_Financial_Analysis_Spreadsheet.xlsx',
    originalName: 'Q3_Financial_Analysis_Spreadsheet.xlsx',
    storagePath: 'demo/financial.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    category: 'spreadsheet',
    size: 1140000,
    ownerId: 'demo-user-123',
    ownerEmail: 'demo@cloudmind.ai',
    folderId: null,
    isStarred: false,
    isDeleted: false,
    createdAt: Date.now() - 86400000 * 2,
    updatedAt: Date.now() - 86400000 * 2,
    aiSummary: 'Summary of quarterly revenue, cloud infrastructure spend, and customer acquisition efficiency.',
    aiTags: ['finance', 'q3', 'analytics']
  },
  {
    id: 'mock-file-3',
    name: 'Brand_Identity_Concept.png',
    originalName: 'Brand_Identity_Concept.png',
    storagePath: 'demo/brand.png',
    downloadUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80',
    mimeType: 'image/png',
    category: 'image',
    size: 3890000,
    ownerId: 'demo-user-123',
    ownerEmail: 'demo@cloudmind.ai',
    folderId: null,
    isStarred: true,
    isDeleted: false,
    createdAt: Date.now() - 86400000 * 5,
    updatedAt: Date.now() - 86400000 * 5,
    aiSummary: 'High-resolution logo mark and color spectrum study featuring electric indigo and obsidian accents.',
    aiTags: ['design', 'branding', 'graphics']
  },
  {
    id: 'mock-file-4',
    name: 'Meeting_Notes_Architecture_Review.txt',
    originalName: 'Meeting_Notes_Architecture_Review.txt',
    storagePath: 'demo/meeting.txt',
    mimeType: 'text/plain',
    category: 'document',
    size: 15400,
    ownerId: 'demo-user-123',
    ownerEmail: 'demo@cloudmind.ai',
    folderId: null,
    isStarred: false,
    isDeleted: false,
    createdAt: Date.now() - 3600000 * 12,
    updatedAt: Date.now() - 3600000 * 12,
    aiSummary: 'Discussion points on end-to-end encryption, Firestore rule tests, and mobile push notifications via FCM.',
    aiTags: ['notes', 'architecture', 'security']
  }
];

const initialMockFolders: FolderItem[] = [
  {
    id: 'folder-1',
    name: 'Project Blueprints',
    ownerId: 'demo-user-123',
    parentFolderId: null,
    isDeleted: false,
    createdAt: Date.now() - 86400000 * 10,
    updatedAt: Date.now() - 86400000 * 10
  },
  {
    id: 'folder-2',
    name: 'Finance & Invoices',
    ownerId: 'demo-user-123',
    parentFolderId: null,
    isDeleted: false,
    createdAt: Date.now() - 86400000 * 7,
    updatedAt: Date.now() - 86400000 * 7
  }
];

export const FileProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { userProfile, currentUser } = useAuth();
  const { showSuccess, showShare, showError, showInfo } = useNotifications();
  const [files, setFiles] = useState<FileItem[]>(() => (isFirebaseConfigured ? [] : initialMockFiles));
  const [folders, setFolders] = useState<FolderItem[]>(() => (isFirebaseConfigured ? [] : initialMockFolders));
  const [sharedFiles, setSharedFiles] = useState<ShareItem[]>([]);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [activeUploads, setActiveUploads] = useState<UploadTaskProgress[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedFileForPreview, setSelectedFileForPreview] = useState<FileItem | null>(null);
  const [selectedFileForAI, setSelectedFileForAI] = useState<FileItem | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<FileCategory | 'all'>('all');

  // In-App Notifications State
  const [firestoreNotifications, setFirestoreNotifications] = useState<InAppNotification[]>([]);
  const [readNotificationIds, setReadNotificationIds] = useState<Set<string>>(new Set());
  const [dismissedNotificationIds, setDismissedNotificationIds] = useState<Set<string>>(new Set());

  const seenShareIdsRef = useRef<Set<string>>(new Set());
  const hasInitialSharesLoadedRef = useRef(false);
  const openSharedFileRef = useRef<(fileId: string) => Promise<void>>(async () => {});
  const showShareRef = useRef(showShare);
  const showErrorRef = useRef(showError);

  useEffect(() => {
    showShareRef.current = showShare;
    showErrorRef.current = showError;
  }, [showShare, showError]);

  const userId = currentUser?.uid || userProfile?.uid;

  // Sync stored read and dismissed notification IDs from localStorage
  useEffect(() => {
    if (!userId) {
      setReadNotificationIds(new Set());
      setDismissedNotificationIds(new Set());
      seenShareIdsRef.current.clear();
      hasInitialSharesLoadedRef.current = false;
      return;
    }
    try {
      const storedRead = localStorage.getItem(`cm_read_notifs_${userId}`);
      if (storedRead) setReadNotificationIds(new Set(JSON.parse(storedRead)));
      const storedDismissed = localStorage.getItem(`cm_dismissed_notifs_${userId}`);
      if (storedDismissed) setDismissedNotificationIds(new Set(JSON.parse(storedDismissed)));
    } catch {
      // Ignore storage errors
    }
    seenShareIdsRef.current.clear();
    hasInitialSharesLoadedRef.current = false;
  }, [userId]);

  const getFileDownloadUrl = useCallback(async (file: FileItem, inline: boolean = false) => {
    if (file.storageProvider === 'supabase') {
      if (!currentUser) throw new Error('Sign in before downloading a file.');
      const result = await invokeStorageFunction<{ url: string }>(
        await currentUser.getIdToken(),
        {
          action: 'create-download',
          fileId: file.id,
          storagePath: file.storagePath,
          fileName: file.name,
          inline
        }
      );
      return result.url;
    }
    if (file.downloadUrl) return file.downloadUrl;
    if (file.storagePath && isFirebaseConfigured) {
      return getDownloadURL(ref(storage, file.storagePath));
    }
    return undefined;
  }, [currentUser]);

  // Open shared file helper
  const openSharedFile = useCallback(async (fileId: string) => {
    try {
      const owned = files.find(f => f.id === fileId);
      if (owned) {
        setSelectedFileForPreview(owned);
        return;
      }
      if (isFirebaseConfigured) {
        const snap = await getDoc(doc(db, 'files', fileId));
        if (snap.exists()) {
          setSelectedFileForPreview({ ...snap.data(), id: snap.id } as FileItem);
          return;
        }
      }
      const share = sharedFiles.find(s => s.fileId === fileId);
      if (share) {
        setSelectedFileForPreview({
          id: share.fileId,
          name: share.fileName,
          originalName: share.fileName,
          storagePath: '',
          mimeType: share.fileMimeType,
          category: getFileCategory(share.fileMimeType, share.fileName),
          size: share.fileSize,
          ownerId: share.ownerId,
          ownerEmail: share.ownerEmail,
          folderId: null,
          isStarred: false,
          isDeleted: false,
          createdAt: share.createdAt,
          updatedAt: share.createdAt
        });
        return;
      }
      showInfo('This shared file is no longer available.');
    } catch (err: any) {
      showError(`Could not open shared file: ${err?.message || err}`);
    }
  }, [files, sharedFiles, showInfo, showError]);

  useEffect(() => {
    openSharedFileRef.current = openSharedFile;
  }, [openSharedFile]);

  // Realtime Firestore listeners when configured
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    if (!userId) {
      setFiles([]);
      setFolders([]);
      setSharedFiles([]);
      setFirestoreNotifications([]);
      setCurrentFolderId(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setFiles([]);
    setFolders([]);
    setSharedFiles([]);
    setFirestoreNotifications([]);

    // 1. Files listener
    const filesQuery = query(
      collection(db, 'files'),
      where('ownerId', '==', userId)
    );

    const unsubFiles = onSnapshot(filesQuery, (snap) => {
      const items = snap.docs
        .map(d => ({ ...d.data(), id: d.id } as FileItem))
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      setFiles(items);
      setLoading(false);
    }, (error) => {
      console.error('Failed to load files:', error);
      showErrorRef.current('Could not sync your files from Cloud Firestore.');
      setLoading(false);
    });

    // 2. Folders listener
    const foldersQuery = query(
      collection(db, 'folders'),
      where('ownerId', '==', userId)
    );

    const unsubFolders = onSnapshot(foldersQuery, (snap) => {
      const fList = snap.docs.map(d => ({ ...d.data(), id: d.id } as FolderItem));
      setFolders(fList);
    }, (error) => {
      console.error('Failed to load folders:', error);
    });

    // 3. Shared With Me listener (by userId and by email)
    const userEmail = (currentUser?.email || userProfile?.email || '').toLowerCase().trim();
    let sharesById: Record<string, ShareItem> = {};
    let sharesByEmail: Record<string, ShareItem> = {};

    const updateCombinedShares = () => {
      const merged = { ...sharesById, ...sharesByEmail };
      const sList = Object.values(merged).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setSharedFiles(sList);

      if (!hasInitialSharesLoadedRef.current) {
        // Initial load: populate seen set without notifying
        sList.forEach(item => seenShareIdsRef.current.add(item.id));
        hasInitialSharesLoadedRef.current = true;
      } else {
        // Realtime arrival of new shared files
        sList.forEach(item => {
          if (!seenShareIdsRef.current.has(item.id)) {
            seenShareIdsRef.current.add(item.id);
            tryPlayNotificationTone();
            showShareRef.current(
              `"${item.fileName}" was shared with you by ${item.ownerEmail || 'a teammate'} (${item.permission} access).`,
              {
                title: 'New File Received',
                action: {
                  label: 'Preview',
                  onClick: () => {
                    void openSharedFileRef.current(item.fileId);
                  }
                }
              }
            );
          }
        });
      }
    };

    const sharesQuery = query(
      collection(db, 'shares'),
      where('sharedWithId', '==', userId)
    );

    const unsubShares = onSnapshot(sharesQuery, (snap) => {
      sharesById = {};
      snap.docs.forEach(d => {
        sharesById[d.id] = { ...d.data(), id: d.id } as ShareItem;
      });
      updateCombinedShares();
    }, (error) => {
      console.error('Failed to load shared files by ID:', error);
    });

    let unsubEmailShares: (() => void) | undefined;
    if (userEmail) {
      const emailSharesQuery = query(
        collection(db, 'shares'),
        where('sharedWithEmail', '==', userEmail)
      );
      unsubEmailShares = onSnapshot(emailSharesQuery, (snap) => {
        sharesByEmail = {};
        snap.docs.forEach(d => {
          const item = { ...d.data(), id: d.id } as ShareItem;
          sharesByEmail[d.id] = item;
          // If this share was created before recipient was linked, link it now
          if (userId && (!item.sharedWithId || item.sharedWithId !== userId)) {
            void updateDoc(doc(db, 'shares', d.id), { sharedWithId: userId }).catch(() => {});
          }
        });
        updateCombinedShares();
      }, (error) => {
        console.error('Failed to load shared files by email:', error);
      });
    }

    // 4. In-App Notifications listener
    let unsubNotifications: (() => void) | undefined;
    try {
      const notifQuery = query(
        collection(db, 'notifications'),
        where('userId', '==', userId)
      );
      unsubNotifications = onSnapshot(notifQuery, (snap) => {
        const notifList: InAppNotification[] = snap.docs.map(d => ({
          ...d.data(),
          id: d.id
        } as InAppNotification));
        setFirestoreNotifications(notifList);
      }, (error) => {
        console.warn('Notifications listener warning:', error);
      });
    } catch (e) {
      console.warn('Could not initialize notifications subscription:', e);
    }

    return () => {
      unsubFiles();
      unsubFolders();
      unsubShares();
      unsubEmailShares?.();
      unsubNotifications?.();
    };
  }, [userId, currentUser?.email, userProfile?.email]);

  // Combined In-App Notifications (Firestore records + received shared items)
  const inAppNotifications = useMemo(() => {
    const combined: InAppNotification[] = [];
    const seenFileIds = new Set<string>();

    // 1. Add Firestore notifications
    firestoreNotifications.forEach(n => {
      if (!dismissedNotificationIds.has(n.id)) {
        combined.push({
          ...n,
          read: n.read || readNotificationIds.has(n.id)
        });
        if (n.fileId) seenFileIds.add(n.fileId);
      }
    });

    // 2. Synthesize notification for received shared files that don't have an explicit Firestore record
    sharedFiles.forEach(share => {
      const synthId = `share-synth-${share.id}`;
      if (!dismissedNotificationIds.has(synthId) && (!share.fileId || !seenFileIds.has(share.fileId))) {
        combined.push({
          id: synthId,
          title: 'New File Shared with You',
          message: `${share.ownerEmail || 'A teammate'} shared "${share.fileName}" with you (${share.permission} access).`,
          type: 'share',
          read: readNotificationIds.has(synthId),
          fileId: share.fileId,
          fileName: share.fileName,
          senderEmail: share.ownerEmail,
          permission: share.permission,
          createdAt: share.createdAt || Date.now()
        });
      }
    });

    return combined.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }, [firestoreNotifications, sharedFiles, readNotificationIds, dismissedNotificationIds]);

  const unreadNotificationsCount = useMemo(() => {
    return inAppNotifications.filter(n => !n.read).length;
  }, [inAppNotifications]);

  const markNotificationAsRead = useCallback(async (id: string) => {
    if (!id.startsWith('share-synth-') && isFirebaseConfigured) {
      try {
        await updateDoc(doc(db, 'notifications', id), { read: true });
      } catch (err) {
        console.warn('Could not mark notification read in Firestore:', err);
      }
    }
    setReadNotificationIds(prev => {
      const next = new Set(prev).add(id);
      if (userId) {
        try {
          localStorage.setItem(`cm_read_notifs_${userId}`, JSON.stringify(Array.from(next)));
        } catch {}
      }
      return next;
    });
  }, [userId]);

  const markAllNotificationsAsRead = useCallback(async () => {
    const allIds = inAppNotifications.map(n => n.id);
    if (isFirebaseConfigured) {
      for (const n of inAppNotifications) {
        if (!n.id.startsWith('share-synth-') && !n.read) {
          try {
            await updateDoc(doc(db, 'notifications', n.id), { read: true });
          } catch {}
        }
      }
    }
    setReadNotificationIds(prev => {
      const next = new Set([...prev, ...allIds]);
      if (userId) {
        try {
          localStorage.setItem(`cm_read_notifs_${userId}`, JSON.stringify(Array.from(next)));
        } catch {}
      }
      return next;
    });
  }, [inAppNotifications, userId]);

  const clearNotification = useCallback(async (id: string) => {
    if (!id.startsWith('share-synth-') && isFirebaseConfigured) {
      try {
        await deleteDoc(doc(db, 'notifications', id));
      } catch (err) {
        console.warn('Could not delete notification in Firestore:', err);
      }
    }
    setDismissedNotificationIds(prev => {
      const next = new Set(prev).add(id);
      if (userId) {
        try {
          localStorage.setItem(`cm_dismissed_notifs_${userId}`, JSON.stringify(Array.from(next)));
        } catch {}
      }
      return next;
    });
  }, [userId]);

  const uploadToFirebaseStorage = (
    file: File,
    storagePath: string,
    uploadId: string
  ): Promise<string> => {
    return new Promise((resolve, reject) => {
      const storageRef = ref(storage, storagePath);
      const task = uploadBytesResumable(storageRef, file, {
        contentType: file.type || 'application/octet-stream'
      });

      task.on(
        'state_changed',
        (snapshot) => {
          const pct = snapshot.totalBytes > 0
            ? Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 95)
            : 10;
          setActiveUploads(prev => prev.map(upload =>
            upload.id === uploadId ? { ...upload, progress: pct } : upload
          ));
        },
        (error) => reject(error),
        () => {
          void getDownloadURL(task.snapshot.ref).then(resolve, reject);
        }
      );
    });
  };

  // Upload files handler
  const uploadFiles = async (fileList: FileList | File[], folderId: string | null = currentFolderId) => {
    const fileArray = Array.from(fileList);
    let uploadedCount = 0;

    for (const file of fileArray) {
      const uploadId = `upload-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      setActiveUploads(prev => [...prev, { id: uploadId, fileName: file.name, progress: 0, status: 'uploading' }]);

      try {
        if (file.size > MAX_FILE_SIZE_BYTES) {
          throw new Error(`${file.name} exceeds the 100 MB upload limit.`);
        }

        const category = getFileCategory(file.type, file.name);
        const createdAt = Date.now();
        const targetFolderId = folderId ?? null;

        if (!isFirebaseConfigured || !userId) {
          const newFile: FileItem = {
            id: `mock-${createdAt}-${Math.random().toString(36).slice(2, 8)}`,
            name: file.name,
            originalName: file.name,
            storagePath: `demo/${file.name}`,
            downloadUrl: URL.createObjectURL(file),
            mimeType: file.type || 'application/octet-stream',
            category,
            size: file.size,
            ownerId: userId || 'demo-user-123',
            ownerEmail: userProfile?.email || 'demo@cloudmind.ai',
            folderId: targetFolderId,
            isStarred: false,
            isDeleted: false,
            createdAt,
            updatedAt: createdAt,
          };
          setFiles(prev => [newFile, ...prev]);
        } else {
          if (!currentUser) throw new Error('Sign in before uploading a file.');

          const fileDocRef = doc(collection(db, 'files'));
          const fileItem: FileItem = {
            id: fileDocRef.id,
            name: file.name,
            originalName: file.name,
            storagePath: '',
            storageProvider: 'firebase',
            mimeType: file.type || 'application/octet-stream',
            category,
            size: file.size,
            ownerId: userId,
            ownerEmail: userProfile?.email || currentUser.email || '',
            folderId: targetFolderId,
            isStarred: false,
            isDeleted: false,
            createdAt,
            updatedAt: createdAt
          };

          let uploadedViaSupabase = false;
          let supabaseFailure: unknown = null;
          if (isSupabaseConfigured) {
            try {
              const uploadDetails = await invokeStorageFunction<{ path: string; token: string }>(
                await currentUser.getIdToken(),
                {
                  action: 'create-upload',
                  fileId: fileDocRef.id,
                  fileName: file.name,
                  mimeType: fileItem.mimeType,
                  size: file.size
                }
              );
              setActiveUploads(prev => prev.map(upload =>
                upload.id === uploadId ? { ...upload, progress: 50 } : upload
              ));
              const { error: uploadError } = await getSupabaseClient()
                .storage
                .from(SUPABASE_STORAGE_BUCKET)
                .uploadToSignedUrl(uploadDetails.path, uploadDetails.token, file, {
                  contentType: fileItem.mimeType,
                  upsert: false
                });
              if (uploadError) throw uploadError;
              fileItem.storageProvider = 'supabase';
              fileItem.storagePath = uploadDetails.path;
              uploadedViaSupabase = true;
            } catch (supabaseError) {
              supabaseFailure = supabaseError;
              console.warn('Supabase upload failed, trying Firebase Storage fallback:', supabaseError);
            }
          }

          if (!uploadedViaSupabase) {
            const safeName = file.name.trim().replace(/[\\/\x00-\x1f]/g, '_').slice(0, 180) || 'file';
            const firebasePath = `users/${userId}/files/${fileDocRef.id}/${safeName}`;
            try {
              const downloadUrl = await uploadToFirebaseStorage(file, firebasePath, uploadId);
              fileItem.storageProvider = 'firebase';
              fileItem.storagePath = firebasePath;
              fileItem.downloadUrl = downloadUrl;
            } catch (firebaseError) {
              if (supabaseFailure) {
                const sbMsg = supabaseFailure instanceof Error ? supabaseFailure.message : String(supabaseFailure);
                throw new Error(`Supabase upload error: ${sbMsg}`);
              }
              throw firebaseError;
            }
          }

          await setDoc(fileDocRef, fileItem);
          // Atomically update the user's storage usage so it persists across reloads
          await updateDoc(doc(db, 'users', userId), { storageUsed: increment(file.size) }).catch(() => {/* non-critical */});
          setFiles(prev => [fileItem, ...prev.filter(existing => existing.id !== fileItem.id)]);
        }

        // Ensure newly uploaded files aren't hidden by an active category filter or search
        if (selectedCategory !== 'all') setSelectedCategory('all');
        if (searchQuery.trim()) setSearchQuery('');

        setActiveUploads(prev => prev.map(upload =>
          upload.id === uploadId ? { ...upload, progress: 100, status: 'completed' } : upload
        ));
        uploadedCount += 1;
        showSuccess(`"${file.name}" uploaded successfully.`);
        setTimeout(() => {
          setActiveUploads(prev => prev.filter(upload => upload.id !== uploadId));
        }, 3000);
      } catch (error) {
        console.error(`Upload failed for ${file.name}:`, error);
        const message = error instanceof Error ? error.message : 'Upload failed.';
        setActiveUploads(prev => prev.map(upload =>
          upload.id === uploadId ? { ...upload, status: 'error', error: message } : upload
        ));
        showError(`Failed to upload "${file.name}": ${message}`);
      }
    }

    return uploadedCount;
  };

  const createFolder = async (name: string, parentFolderId: string | null = currentFolderId) => {
    if (!isFirebaseConfigured || !userId) {
      const newFolder: FolderItem = {
        id: `folder-${Date.now()}`,
        name,
        ownerId: userId || 'demo-user-123',
        parentFolderId,
        isDeleted: false,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      setFolders(prev => [...prev, newFolder]);
      return;
    }

    await addDoc(collection(db, 'folders'), {
      name,
      ownerId: userId,
      parentFolderId,
      isDeleted: false,
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
  };

  const renameFile = async (fileId: string, newName: string) => {
    if (!isFirebaseConfigured) {
      setFiles(prev => prev.map(f => f.id === fileId ? { ...f, name: newName, updatedAt: Date.now() } : f));
      return;
    }
    await updateDoc(doc(db, 'files', fileId), { name: newName, updatedAt: Date.now() });
  };

  const renameFolder = async (folderId: string, newName: string) => {
    if (!isFirebaseConfigured) {
      setFolders(prev => prev.map(f => f.id === folderId ? { ...f, name: newName, updatedAt: Date.now() } : f));
      return;
    }
    await updateDoc(doc(db, 'folders', folderId), { name: newName, updatedAt: Date.now() });
  };

  const ensureFolderIsEmpty = (folderId: string) => {
    if (files.some(file => file.folderId === folderId) ||
        folders.some(folder => folder.parentFolderId === folderId)) {
      throw new Error('Only empty folders can be moved to or deleted from Trash.');
    }
  };

  const trashFolder = async (folderId: string) => {
    const folder = folders.find(item => item.id === folderId);
    if (!folder) throw new Error('Folder not found.');
    ensureFolderIsEmpty(folderId);

    if (!isFirebaseConfigured) {
      setFolders(prev => prev.map(item =>
        item.id === folderId ? { ...item, isDeleted: true, deletedAt: Date.now() } : item
      ));
      return;
    }
    await updateDoc(doc(db, 'folders', folderId), { isDeleted: true, deletedAt: Date.now() });
  };

  const restoreFolder = async (folderId: string) => {
    if (!isFirebaseConfigured) {
      setFolders(prev => prev.map(item =>
        item.id === folderId ? { ...item, isDeleted: false, deletedAt: null } : item
      ));
      return;
    }
    await updateDoc(doc(db, 'folders', folderId), { isDeleted: false, deletedAt: null });
  };

  const deleteFolderPermanently = async (folderId: string) => {
    const folder = folders.find(item => item.id === folderId);
    if (!folder) throw new Error('Folder not found.');
    ensureFolderIsEmpty(folderId);

    if (!isFirebaseConfigured) {
      setFolders(prev => prev.filter(item => item.id !== folderId));
      return;
    }
    await deleteDoc(doc(db, 'folders', folderId));
  };

  const moveFile = async (fileId: string, targetFolderId: string | null) => {
    if (!isFirebaseConfigured) {
      setFiles(prev => prev.map(f => f.id === fileId ? { ...f, folderId: targetFolderId, updatedAt: Date.now() } : f));
      return;
    }
    await updateDoc(doc(db, 'files', fileId), { folderId: targetFolderId, updatedAt: Date.now() });
  };

  const toggleStar = async (fileId: string, currentStarred: boolean) => {
    if (!isFirebaseConfigured) {
      setFiles(prev => prev.map(f => f.id === fileId ? { ...f, isStarred: !currentStarred } : f));
      return;
    }
    await updateDoc(doc(db, 'files', fileId), { isStarred: !currentStarred, updatedAt: Date.now() });
  };

  const trashFile = async (fileId: string) => {
    if (!isFirebaseConfigured) {
      setFiles(prev => prev.map(f => f.id === fileId ? { ...f, isDeleted: true, deletedAt: Date.now() } : f));
      return;
    }
    await updateDoc(doc(db, 'files', fileId), { isDeleted: true, deletedAt: Date.now() });
  };

  const restoreFile = async (fileId: string) => {
    if (!isFirebaseConfigured) {
      setFiles(prev => prev.map(f => f.id === fileId ? { ...f, isDeleted: false, deletedAt: null } : f));
      return;
    }
    await updateDoc(doc(db, 'files', fileId), { isDeleted: false, deletedAt: null });
  };

  const deleteFilePermanently = async (fileId: string) => {
    const file = files.find(f => f.id === fileId);
    if (!isFirebaseConfigured) {
      setFiles(prev => prev.filter(f => f.id !== fileId));
      return;
    }

    if (file && file.storagePath) {
      try {
        if (file.storageProvider === 'supabase') {
          if (!currentUser) throw new Error('Sign in before deleting a file.');
          await invokeStorageFunction<{ success: boolean }>(
            await currentUser.getIdToken(),
            { action: 'delete-file', fileId, storagePath: file.storagePath }
          );
        } else {
          const fileRef = ref(storage, file.storagePath);
          await deleteObject(fileRef);
        }
      } catch (error) {
        if (
          typeof error === 'object' &&
          error !== null &&
          'code' in error &&
          error.code === 'storage/object-not-found'
        ) {
          console.info(`Storage object for ${fileId} was already absent.`);
        } else {
          throw error;
        }
      }
    }
    await deleteDoc(doc(db, 'files', fileId));
    // Decrement user's storage usage atomically
    if (file && userId) {
      await updateDoc(doc(db, 'users', userId), { storageUsed: increment(-file.size) }).catch(() => {/* non-critical */});
    }
  };

  const shareFile = async (fileId: string, targetEmail: string, permission: 'viewer' | 'editor') => {
    const normalizedEmail = targetEmail.toLowerCase().trim();
    if (!normalizedEmail) {
      throw new Error('Please enter a recipient email.');
    }
    const myEmail = (currentUser?.email || userProfile?.email || '').toLowerCase().trim();
    if (myEmail && normalizedEmail === myEmail) {
      throw new Error('You cannot share a file with yourself.');
    }

    if (!isFirebaseConfigured || !userId) {
      const targetFile = files.find(f => f.id === fileId);
      const mockShare: ShareItem = {
        id: `share-${Date.now()}`,
        fileId,
        fileName: targetFile?.name || 'Document',
        fileMimeType: targetFile?.mimeType || 'application/octet-stream',
        fileSize: targetFile?.size || 0,
        ownerId: userId || 'demo-user-123',
        ownerEmail: myEmail || 'demo@cloudmind.ai',
        sharedWithEmail: normalizedEmail,
        sharedWithId: 'demo-shared-user',
        permission,
        createdAt: Date.now()
      };
      setSharedFiles(prev => [mockShare, ...prev]);
      return;
    }

    const fileRef = doc(db, 'files', fileId);
    const fileSnap = await getDoc(fileRef);
    if (!fileSnap.exists()) {
      throw new Error('File not found.');
    }
    const fileData = fileSnap.data() as FileItem;
    if (fileData.ownerId !== userId) {
      throw new Error('Only the file owner can share this document.');
    }

    // Check if recipient is a registered user in users collection
    let recipientUid: string | null = null;
    try {
      const userQuery = query(collection(db, 'users'), where('email', '==', normalizedEmail), limit(1));
      const userSnap = await getDocs(userQuery);
      if (!userSnap.empty) {
        recipientUid = userSnap.docs[0].id;
      } else {
        // Fallback: check all users for case-insensitive match
        const allUsers = await getDocs(collection(db, 'users'));
        const matched = allUsers.docs.find(d => (d.data().email || '').toLowerCase().trim() === normalizedEmail);
        if (matched) {
          recipientUid = matched.id;
        }
      }
    } catch (err) {
      console.warn('Could not query users collection by email:', err);
    }

    if (recipientUid && recipientUid === userId) {
      throw new Error('You cannot share a file with yourself.');
    }

    // 1. Update file doc in Firestore with shared user / email and permissions
    const fileUpdates: Record<string, any> = {
      sharedWithEmails: arrayUnion(normalizedEmail),
      updatedAt: Date.now()
    };
    if (recipientUid) {
      fileUpdates.sharedWith = arrayUnion(recipientUid);
      fileUpdates[`sharedPermissions.${recipientUid}`] = permission;
    }
    const safeEmailKey = normalizedEmail.replace(/[.#$[\]]/g, '_');
    fileUpdates[`sharedPermissionsByEmail.${safeEmailKey}`] = permission;

    await updateDoc(fileRef, fileUpdates);

    // 2. Create or update document in shares collection
    const shareDocId = recipientUid ? `${fileId}_${recipientUid}` : `${fileId}_${safeEmailKey}`;
    const shareRecord: Record<string, any> = {
      id: shareDocId,
      fileId,
      fileName: fileData.name,
      fileMimeType: fileData.mimeType || 'application/octet-stream',
      fileSize: fileData.size || 0,
      ownerId: userId,
      ownerEmail: myEmail || fileData.ownerEmail || 'Unknown',
      sharedWithEmail: normalizedEmail,
      sharedWithId: recipientUid || '',
      permission,
      createdAt: Date.now()
    };
    await setDoc(doc(db, 'shares', shareDocId), shareRecord);

    // 3. If recipient has a registered account, post in-app notification
    if (recipientUid) {
      try {
        await addDoc(collection(db, 'notifications'), {
          userId: recipientUid,
          title: 'New File Shared with You',
          message: `${myEmail || 'A teammate'} shared "${fileData.name}" with you (${permission} access).`,
          read: false,
          type: 'share',
          fileId,
          fileName: fileData.name,
          senderEmail: myEmail || fileData.ownerEmail || 'A teammate',
          permission,
          createdAt: Date.now()
        });
      } catch (notifErr) {
        console.warn('Could not create notification for recipient:', notifErr);
      }
    }
  };

  return (
    <FileContext.Provider
      value={{
        files,
        folders,
        sharedFiles,
        currentFolderId,
        setCurrentFolderId,
        activeUploads,
        loading,
        uploadFiles,
        getFileDownloadUrl,
        createFolder,
        renameFile,
        renameFolder,
        trashFolder,
        restoreFolder,
        deleteFolderPermanently,
        moveFile,
        toggleStar,
        trashFile,
        restoreFile,
        deleteFilePermanently,
        shareFile,
        selectedFileForPreview,
        setSelectedFileForPreview,
        selectedFileForAI,
        setSelectedFileForAI,
        searchQuery,
        setSearchQuery,
        selectedCategory,
        setSelectedCategory,
        inAppNotifications,
        unreadNotificationsCount,
        markNotificationAsRead,
        markAllNotificationsAsRead,
        clearNotification,
        openSharedFile
      }}
    >
      {children}
    </FileContext.Provider>
  );
};

export const useFiles = () => {
  const context = useContext(FileContext);
  if (!context) {
    throw new Error('useFiles must be used within a FileProvider');
  }
  return context;
};
