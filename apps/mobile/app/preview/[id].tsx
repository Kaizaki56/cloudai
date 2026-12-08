import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Alert
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { doc, getDoc } from 'firebase/firestore';
import { FileItem, formatBytes, formatDate } from '@cloudmind/shared';
import { useFiles } from '../../src/context/FileContext';
import { db, isFirebaseConfigured } from '../../src/lib/firebase';

export default function FilePreviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { files, shareFileDirectly, getFileDownloadUrl } = useFiles();
  const fileId = Array.isArray(id) ? id[0] : id;
  const [remoteFile, setRemoteFile] = useState<FileItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloadUrl, setDownloadUrl] = useState<string>();
  const localFile = files.find(item => item.id === fileId);
  const file = localFile || (remoteFile?.id === fileId ? remoteFile : null);

  useEffect(() => {
    if (!file) {
      setDownloadUrl(undefined);
      return;
    }
    let active = true;
    getFileDownloadUrl(file)
      .then(url => {
        if (active) setDownloadUrl(url);
      })
      .catch(error => {
        console.error(`Failed to get download link for ${file.name}:`, error);
        if (active) setDownloadUrl(undefined);
      });
    return () => {
      active = false;
    };
  }, [file?.id, getFileDownloadUrl]);

  useEffect(() => {
    if (!fileId || localFile || !isFirebaseConfigured) return;

    let active = true;
    setRemoteFile(null);
    setLoading(true);
    getDoc(doc(db, 'files', fileId))
      .then(snapshot => {
        if (active && snapshot.exists()) {
          setRemoteFile({ id: snapshot.id, ...snapshot.data() } as FileItem);
        }
      })
      .catch(error => {
        console.error('Failed to load shared file:', error);
        if (active) Alert.alert('Preview Unavailable', 'Could not load this file.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fileId, localFile]);

  const openFile = async () => {
    if (!downloadUrl) {
      Alert.alert('File Unavailable', 'This file does not have a download link.');
      return;
    }
    try {
      await Linking.openURL(downloadUrl);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not open this file.';
      Alert.alert('Open Failed', message);
    }
  };

  if (loading && !file) {
    return <ActivityIndicator style={styles.loader} size="large" color="#2563EB" />;
  }

  if (!file) {
    return (
      <View style={styles.empty}>
        <Ionicons name="document-outline" size={44} color="#94A3B8" />
        <Text style={styles.emptyTitle}>File not found</Text>
        <Text style={styles.emptyText}>It may have been deleted or you may not have access.</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.preview}>
        {file.category === 'image' && downloadUrl ? (
          <Image source={{ uri: downloadUrl }} style={styles.image} resizeMode="contain" />
        ) : (
          <View style={styles.fileIcon}>
            <Ionicons
              name={file.category === 'pdf' ? 'document-text-outline' : 'document-outline'}
              size={64}
              color="#2563EB"
            />
          </View>
        )}
      </View>

      <Text style={styles.name}>{file.name}</Text>
      <Text style={styles.metadata}>
        {file.category.toUpperCase()} · {formatBytes(file.size)} · {formatDate(file.updatedAt)}
      </Text>

      <View style={styles.actions}>
        <TouchableOpacity style={styles.primaryButton} onPress={() => void openFile()}>
          <Ionicons name="open-outline" size={18} color="#FFFFFF" />
          <Text style={styles.primaryButtonText}>Open file</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => {
            void shareFileDirectly(file)
              .then(() => {
                Alert.alert('Success', 'File shared successfully.');
              })
              .catch(error => {
                const message = error instanceof Error ? error.message : 'Could not share this file.';
                Alert.alert('Share Failed', message);
              });
          }}
        >
          <Ionicons name="share-outline" size={18} color="#2563EB" />
          <Text style={styles.secondaryButtonText}>Share</Text>
        </TouchableOpacity>
      </View>

      {file.aiSummary ? (
        <View style={styles.summaryCard}>
          <Text style={styles.summaryTitle}>AI Summary</Text>
          <Text style={styles.summaryText}>{file.aiSummary}</Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 40 },
  loader: { flex: 1 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: '#F8FAFC' },
  emptyTitle: { marginTop: 12, fontSize: 17, fontWeight: '700', color: '#0F172A' },
  emptyText: { marginTop: 6, color: '#64748B', textAlign: 'center', lineHeight: 20 },
  preview: {
    minHeight: 260,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  image: { width: '100%', height: 320 },
  fileIcon: { width: 140, height: 140, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EFF6FF' },
  name: { marginTop: 18, fontSize: 18, fontWeight: '700', color: '#0F172A' },
  metadata: { marginTop: 6, fontSize: 12, color: '#64748B' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 18 },
  primaryButton: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, padding: 13, borderRadius: 13, backgroundColor: '#2563EB' },
  primaryButtonText: { color: '#FFFFFF', fontWeight: '700' },
  secondaryButton: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, paddingHorizontal: 18, borderRadius: 13, backgroundColor: '#EFF6FF' },
  secondaryButtonText: { color: '#2563EB', fontWeight: '700' },
  summaryCard: { marginTop: 20, padding: 16, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' },
  summaryTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A', marginBottom: 8 },
  summaryText: { color: '#475569', fontSize: 13, lineHeight: 20 },
});
