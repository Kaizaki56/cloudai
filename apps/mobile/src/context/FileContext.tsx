import React, { createContext, useCallback, useContext, useState, useEffect } from 'react';
import {
  collection,
  query,
  where,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  doc,
  increment
} from 'firebase/firestore';
import { ref, deleteObject, uploadBytes, getDownloadURL } from 'firebase/storage';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';
import { db, isFirebaseConfigured, storage } from '../lib/firebase';
import { getSupabaseClient, isSupabaseConfigured, SUPABASE_STORAGE_BUCKET } from '../lib/supabase';
import { invokeStorageFunction } from '../lib/storageFunctions';
import { useAuth } from './AuthContext';
import {
  FileItem,
  FolderItem,
  ShareItem,
  MAX_FILE_SIZE_BYTES,
  getFileCategory
} from '@cloudmind/shared';

interface FileContextType {
  files: FileItem[];
  folders: FolderItem[];
  sharedFiles: ShareItem[];
  currentFolderId: string | null;
  setCurrentFolderId: (id: string | null) => void;
  loading: boolean;
  pickAndUploadDocument: (folderId?: string | null) => Promise<void>;
  pickAndUploadMedia: (folderId?: string | null) => Promise<void>;
  getFileDownloadUrl: (file: FileItem) => Promise<string | undefined>;
  createFolder: (name: string, parentFolderId?: string | null) => Promise<void>;
  toggleStar: (fileId: string, currentStarred: boolean) => Promise<void>;
  trashFile: (fileId: string) => Promise<void>;
  restoreFile: (fileId: string) => Promise<void>;
  deleteFilePermanently: (fileId: string) => Promise<void>;
  shareFileDirectly: (file: FileItem) => Promise<void>;
}

const FileContext = createContext<FileContextType | undefined>(undefined);

const initialMobileFiles: FileItem[] = [
  {
    id: 'm-1',
    name: 'Android_Architecture_Spec.pdf',
    originalName: 'Android_Architecture_Spec.pdf',
    storagePath: 'demo/android_spec.pdf',
    downloadUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
    mimeType: 'application/pdf',
    category: 'pdf',
    size: 2840000,
    ownerId: 'demo-mobile-user',
    ownerEmail: 'mobile@cloudmind.ai',
    folderId: null,
    isStarred: true,
    isDeleted: false,
    createdAt: Date.now() - 3600000 * 3,
    updatedAt: Date.now() - 3600000 * 3,
    aiSummary: 'Android mobile app architecture with Expo Router, Firestore sync, and offline cache specs.',
    aiTags: ['android', 'expo', 'react-native']
  },
  {
    id: 'm-2',
    name: 'Mobile_Design_Mockup.png',
    originalName: 'Mobile_Design_Mockup.png',
    storagePath: 'demo/design.png',
    downloadUrl: 'https://images.unsplash.com/photo-1551650975-87deedd944c3?auto=format&fit=crop&w=1000&q=80',
    mimeType: 'image/png',
    category: 'image',
    size: 1450000,
    ownerId: 'demo-mobile-user',
    ownerEmail: 'mobile@cloudmind.ai',
    folderId: null,
    isStarred: false,
    isDeleted: false,
    createdAt: Date.now() - 86400000 * 1,
    updatedAt: Date.now() - 86400000 * 1,
    aiSummary: 'Figma export of mobile dashboard wireframes and color schemes.',
    aiTags: ['design', 'ui', 'mobile']
  }
];

const initialMobileFolders: FolderItem[] = [
  {
    id: 'mf-1',
    name: 'Mobile Documentation',
    ownerId: 'demo-mobile-user',
    parentFolderId: null,
    isDeleted: false,
    createdAt: Date.now() - 86400000 * 5,
    updatedAt: Date.now() - 86400000 * 5
  }
];

export const FileProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, userProfile } = useAuth();
  const [files, setFiles] = useState<FileItem[]>(() => (isFirebaseConfigured ? [] : initialMobileFiles));
  const [folders, setFolders] = useState<FolderItem[]>(() => (isFirebaseConfigured ? [] : initialMobileFolders));
  const [sharedFiles, setSharedFiles] = useState<ShareItem[]>([]);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const userId = currentUser?.uid || userProfile?.uid;
  const getFileDownloadUrl = useCallback(async (file: FileItem) => {
    if (file.storageProvider === 'supabase') {
      if (!currentUser) throw new Error('Sign in before downloading a file.');
      const result = await invokeStorageFunction<{ url: string }>(
        await currentUser.getIdToken(),
        {
          action: 'create-download',
          fileId: file.id,
          storagePath: file.storagePath,
          fileName: file.name,
          inline: true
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

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    if (!userId) {
      setFiles([]);
      setFolders([]);
      setSharedFiles([]);
      setCurrentFolderId(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setFiles([]);
    setFolders([]);
    setSharedFiles([]);

    const fQuery = query(
      collection(db, 'files'),
      where('ownerId', '==', userId)
    );

    const unsubscribeFiles = onSnapshot(fQuery, (snap) => {
      const list = snap.docs
        .map(d => ({ ...d.data(), id: d.id } as FileItem))
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      setFiles(list);
      setLoading(false);
    }, (error) => {
      console.error('Failed to load files:', error);
      setLoading(false);
      Alert.alert('Sync Error', 'Could not load your files. Check your connection and Firebase setup.');
    });

    const foldersQuery = query(
      collection(db, 'folders'),
      where('ownerId', '==', userId),
      where('isDeleted', '==', false)
    );
    const unsubscribeFolders = onSnapshot(foldersQuery, (snap) => {
      setFolders(snap.docs.map(d => ({ ...d.data(), id: d.id } as FolderItem)));
    }, (error) => {
      console.error('Failed to load folders:', error);
      Alert.alert('Sync Error', 'Could not load your folders.');
    });

    const sharesQuery = query(
      collection(db, 'shares'),
      where('sharedWithId', '==', userId)
    );
    const unsubscribeShares = onSnapshot(sharesQuery, (snap) => {
      setSharedFiles(snap.docs.map(d => ({ ...d.data(), id: d.id } as ShareItem)));
    }, (error) => {
      console.error('Failed to load shared files:', error);
      Alert.alert('Sync Error', 'Could not load files shared with you.');
    });

    return () => {
      unsubscribeFiles();
      unsubscribeFolders();
      unsubscribeShares();
    };
  }, [userId]);

  const uploadAsset = async (
    uri: string,
    name: string,
    mimeType: string,
    size: number | undefined,
    folderId: string | null
  ) => {
    const category = getFileCategory(mimeType, name);
    const ownerId = userId || 'demo-mobile-user';
    const createdAt = Date.now();

    if (size && size > MAX_FILE_SIZE_BYTES) {
      throw new Error('Files must be 100 MB or smaller.');
    }

    if (!isFirebaseConfigured) {
      const newFile: FileItem = {
        id: `mobile-${createdAt}-${Math.random().toString(36).slice(2, 8)}`,
        name,
        originalName: name,
        storagePath: `demo/${name}`,
        downloadUrl: uri,
        mimeType,
        category,
        size: size || 0,
        ownerId,
        ownerEmail: userProfile?.email || 'mobile@cloudmind.ai',
        folderId,
        isStarred: false,
        isDeleted: false,
        createdAt,
        updatedAt: createdAt
      };
      setFiles(previous => [newFile, ...previous]);
      Alert.alert('Upload Successful', `"${name}" uploaded successfully.`);
      return;
    }

    try {
      if (!userId || !currentUser) {
        throw new Error('Sign in before uploading files.');
      }

      const response = await fetch(uri);
      if (!response.ok) {
        throw new Error(`Could not read the selected file (${response.status}).`);
      }
      const blob = await response.blob();
      const actualSize = size || blob.size;
      if (actualSize > MAX_FILE_SIZE_BYTES) {
        throw new Error('Files must be 100 MB or smaller.');
      }

      const fileDoc = doc(collection(db, 'files'));
      const newFile: FileItem = {
        id: fileDoc.id,
        name,
        originalName: name,
        storagePath: '',
        storageProvider: 'firebase',
        mimeType,
        category,
        size: actualSize,
        ownerId: userId,
        ownerEmail: userProfile?.email || currentUser.email || 'mobile@cloudmind.ai',
        folderId: folderId ?? null,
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
              fileId: fileDoc.id,
              fileName: name,
              mimeType,
              size: actualSize
            }
          );
          const { error: uploadError } = await getSupabaseClient()
            .storage
            .from(SUPABASE_STORAGE_BUCKET)
            .uploadToSignedUrl(uploadDetails.path, uploadDetails.token, blob, {
              contentType: mimeType,
              upsert: false
            });
          if (uploadError) throw uploadError;
          newFile.storageProvider = 'supabase';
          newFile.storagePath = uploadDetails.path;
          uploadedViaSupabase = true;
        } catch (supabaseError) {
          supabaseFailure = supabaseError;
          console.warn('Supabase upload failed on mobile, trying Firebase Storage fallback:', supabaseError);
        }
      }

      if (!uploadedViaSupabase) {
        const safeName = name.trim().replace(/[\\/\x00-\x1f]/g, '_').slice(0, 180) || 'file';
        const firebasePath = `users/${userId}/files/${fileDoc.id}/${safeName}`;
        const storageRef = ref(storage, firebasePath);
        try {
          await uploadBytes(storageRef, blob, { contentType: mimeType });
          newFile.downloadUrl = await getDownloadURL(storageRef);
          newFile.storageProvider = 'firebase';
          newFile.storagePath = firebasePath;
        } catch (firebaseError) {
          if (supabaseFailure) {
            const sbMsg = supabaseFailure instanceof Error ? supabaseFailure.message : String(supabaseFailure);
            throw new Error(`Supabase upload error: ${sbMsg}`);
          }
          throw firebaseError;
        }
      }

      await setDoc(fileDoc, newFile);
      await updateDoc(doc(db, 'users', userId), { storageUsed: increment(actualSize) }).catch(() => {/* non-critical */});
      setFiles(previous => [newFile, ...previous.filter(existing => existing.id !== newFile.id)]);
      Alert.alert('Upload Successful', `"${name}" uploaded successfully.`);
    } catch (cloudError) {
      console.error('Cloud storage upload failed on mobile:', cloudError);
      const message = cloudError instanceof Error ? cloudError.message : 'Could not upload file.';
      Alert.alert('Upload Failed', message);
    }
  };

  const pickAndUploadDocument = async (folderId: string | null = currentFolderId) => {
    const result = await DocumentPicker.getDocumentAsync({
      copyToCacheDirectory: true,
      multiple: false
    });

    if (result.canceled || !result.assets?.length) return;
    const asset = result.assets[0];
    await uploadAsset(
      asset.uri,
      asset.name,
      asset.mimeType || 'application/octet-stream',
      asset.size,
      folderId
    );
  };

  const pickAndUploadMedia = async (folderId: string | null = currentFolderId) => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.All,
      allowsEditing: false,
      quality: 0.8
    });

    if (res.canceled || !res.assets || res.assets.length === 0) return;
    const asset = res.assets[0];

    const fileName = asset.fileName || `media_${Date.now()}.${asset.type === 'video' ? 'mp4' : 'jpg'}`;
    await uploadAsset(
      asset.uri,
      fileName,
      asset.mimeType || (asset.type === 'video' ? 'video/mp4' : 'image/jpeg'),
      asset.fileSize,
      folderId
    );
  };

  const createFolder = async (name: string, parentFolderId: string | null = currentFolderId) => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      throw new Error('Folder name cannot be empty.');
    }

    const folder: FolderItem = {
      id: `mf-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: trimmedName,
      ownerId: userId || 'demo-mobile-user',
      parentFolderId,
      isDeleted: false,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    if (!isFirebaseConfigured) {
      setFolders(previous => [...previous, folder]);
      return;
    }
    if (!userId) {
      throw new Error('Sign in before creating folders.');
    }
    const { id, ...folderData } = folder;
    const folderRef = doc(collection(db, 'folders'));
    await setDoc(folderRef, { ...folderData, id: folderRef.id });
  };

  const toggleStar = async (fileId: string, currentStarred: boolean) => {
    if (!isFirebaseConfigured) {
      setFiles(previous => previous.map(file =>
        file.id === fileId ? { ...file, isStarred: !currentStarred } : file
      ));
      return;
    }
    await updateDoc(doc(db, 'files', fileId), {
      isStarred: !currentStarred,
      updatedAt: Date.now()
    });
  };

  const trashFile = async (fileId: string) => {
    if (!isFirebaseConfigured) {
      setFiles(previous => previous.map(file =>
        file.id === fileId ? { ...file, isDeleted: true, deletedAt: Date.now() } : file
      ));
      return;
    }
    await updateDoc(doc(db, 'files', fileId), { isDeleted: true, deletedAt: Date.now() });
  };

  const restoreFile = async (fileId: string) => {
    if (!isFirebaseConfigured) {
      setFiles(previous => previous.map(file =>
        file.id === fileId ? { ...file, isDeleted: false, deletedAt: null } : file
      ));
      return;
    }
    await updateDoc(doc(db, 'files', fileId), { isDeleted: false, deletedAt: null });
  };

  const deleteFilePermanently = async (fileId: string) => {
    const file = files.find(item => item.id === fileId);
    if (!isFirebaseConfigured) {
      setFiles(previous => previous.filter(item => item.id !== fileId));
      return;
    }

    if (file?.storagePath) {
      if (file.storageProvider === 'supabase') {
        if (!currentUser) throw new Error('Sign in before deleting a file.');
        await invokeStorageFunction<{ success: boolean }>(
          await currentUser.getIdToken(),
          { action: 'delete-file', fileId }
        );
      } else {
        await deleteObject(ref(storage, file.storagePath));
      }
    }
    await deleteDoc(doc(db, 'files', fileId));
  };

  const shareFileDirectly = async (file: FileItem) => {
    const downloadUrl = await getFileDownloadUrl(file);
    if (!downloadUrl) {
      throw new Error('This file does not have a shareable download URL.');
    }
    if (!(await Sharing.isAvailableAsync())) {
      throw new Error('Sharing is not available on this device.');
    }
    await Sharing.shareAsync(downloadUrl, { dialogTitle: `Share ${file.name}` });
  };

  return (
    <FileContext.Provider
      value={{
        files,
        folders,
        sharedFiles,
        currentFolderId,
        setCurrentFolderId,
        loading,
        pickAndUploadDocument,
        pickAndUploadMedia,
        getFileDownloadUrl,
        createFolder,
        toggleStar,
        trashFile,
        restoreFile,
        deleteFilePermanently,
        shareFileDirectly
      }}
    >
      {children}
    </FileContext.Provider>
  );
};

export const useFiles = () => {
  const ctx = useContext(FileContext);
  if (!ctx) throw new Error('useFiles must be used within FileProvider');
  return ctx;
};
