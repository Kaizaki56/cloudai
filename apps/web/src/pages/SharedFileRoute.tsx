import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { FileItem } from '@cloudmind/shared';
import { useFiles } from '@/context/FileContext';
import { db } from '@/lib/firebase';

export const SharedFileRoute: React.FC = () => {
  const { fileId } = useParams<{ fileId: string }>();
  const { files, setSelectedFileForPreview } = useFiles();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const openFile = async () => {
      if (!fileId) {
        setError('No file was specified.');
        setLoading(false);
        return;
      }

      const localFile = files.find(file => file.id === fileId);
      if (localFile) {
        setSelectedFileForPreview(localFile);
        setLoading(false);
        return;
      }

      try {
        const snapshot = await getDoc(doc(db, 'files', fileId));
        if (!snapshot.exists()) {
          throw new Error('This file does not exist or is no longer shared with you.');
        }
        if (active) {
          setSelectedFileForPreview({ ...snapshot.data(), id: snapshot.id } as FileItem);
        }
      } catch (loadError) {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'Could not open this file.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void openFile();
    return () => {
      active = false;
    };
  }, [fileId, files, setSelectedFileForPreview]);

  if (loading) {
    return <p className="text-sm text-slate-500">Opening shared file…</p>;
  }
  if (error) {
    return <p role="alert" className="text-sm text-rose-600">{error}</p>;
  }
  return <p className="text-sm text-slate-500">File preview opened.</p>;
};
