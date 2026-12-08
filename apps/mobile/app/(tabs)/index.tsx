import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Alert
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { useFiles } from '../../src/context/FileContext';
import { FileThumbnail } from '../../src/components/FileThumbnail';
import { formatBytes, getStorageUsage } from '@cloudmind/shared';

export default function HomeScreen() {
  const router = useRouter();
  const { userProfile } = useAuth();
  const {
    files,
    sharedFiles,
    pickAndUploadDocument,
    pickAndUploadMedia,
    toggleStar
  } = useFiles();

  const [isNotifVisible, setIsNotifVisible] = useState(false);

  const activeFiles = files.filter(f => !f.isDeleted);
  const recentFiles = [...activeFiles].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 5);
  const starredFiles = activeFiles.filter(f => f.isStarred);

  const computedUsed = activeFiles.reduce((acc, f) => acc + f.size, 0);
  const used = computedUsed > 0 ? computedUsed : (userProfile?.storageUsed || 0);
  const quota = userProfile?.storageQuota || 5 * 1024 * 1024 * 1024;
  const storage = getStorageUsage(used, quota);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Welcome Card */}
      <View style={styles.welcomeCard}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={styles.badge}>
            <Ionicons name="sparkles" size={14} color="#FBBF24" />
            <Text style={styles.badgeText}>AI Document Platform</Text>
          </View>
          <TouchableOpacity
            style={styles.notifBtn}
            onPress={() => setIsNotifVisible(true)}
            accessibilityLabel="Notifications"
          >
            <Ionicons name="notifications-outline" size={20} color="#FFFFFF" />
            {sharedFiles.length > 0 && (
              <View style={styles.notifBadge}>
                <Text style={styles.notifBadgeText}>{sharedFiles.length}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
        <Text style={styles.welcomeTitle}>
          Hi, {userProfile?.displayName || 'User'}
        </Text>
        <Text style={styles.welcomeSub}>
          CloudMind AI keeps your files secure with automatic GPT-4o insights.
        </Text>

        {/* Quick Upload Buttons */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.actionBtnPrimary}
            onPress={() => {
              void pickAndUploadDocument().catch(error => {
                const message = error instanceof Error ? error.message : 'Could not upload the selected file.';
                Alert.alert('Upload Failed', message);
              });
            }}
          >
            <Ionicons name="document-attach" size={16} color="#FFFFFF" />
            <Text style={styles.actionBtnTextPrimary}>Upload File</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtnSecondary}
            onPress={() => {
              void pickAndUploadMedia().catch(error => {
                const message = error instanceof Error ? error.message : 'Could not upload the selected media.';
                Alert.alert('Upload Failed', message);
              });
            }}
          >
            <Ionicons name="images" size={16} color="#FFFFFF" />
            <Text style={styles.actionBtnTextSecondary}>Photo / Media</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Notifications Modal */}
      <Modal
        visible={isNotifVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsNotifVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="notifications" size={20} color="#2563EB" />
                <Text style={styles.modalTitle}>Notifications</Text>
                {sharedFiles.length > 0 && (
                  <View style={styles.modalCountBadge}>
                    <Text style={styles.modalCountText}>{sharedFiles.length} new</Text>
                  </View>
                )}
              </View>
              <TouchableOpacity
                onPress={() => setIsNotifVisible(false)}
                style={styles.modalCloseBtn}
              >
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 380 }}>
              {sharedFiles.length === 0 ? (
                <View style={{ alignItems: 'center', paddingVertical: 32 }}>
                  <Ionicons name="notifications-off-outline" size={36} color="#94A3B8" />
                  <Text style={{ fontSize: 13, color: '#64748B', marginTop: 8 }}>
                    No notifications yet
                  </Text>
                </View>
              ) : (
                sharedFiles.map(item => (
                  <TouchableOpacity
                    key={item.id}
                    style={styles.notifItem}
                    onPress={() => {
                      setIsNotifVisible(false);
                      router.push('/(tabs)/shared');
                    }}
                  >
                    <View style={styles.notifItemIcon}>
                      <Ionicons name="share-social-outline" size={20} color="#2563EB" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.notifItemTitle} numberOfLines={1}>
                        New File Shared
                      </Text>
                      <Text style={styles.notifItemSub} numberOfLines={2}>
                        {item.ownerEmail || 'A teammate'} shared "{item.fileName}" ({item.permission} access).
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color="#94A3B8" />
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Storage Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="cloud-outline" size={18} color="#2563EB" />
            <Text style={styles.cardTitle}>Cloud Storage</Text>
          </View>
          <View style={styles.storagePill}>
            <Text style={styles.storagePillText}>{storage.displayPercentage} Used</Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4, marginBottom: 10 }}>
          <Text style={{ fontSize: 20, fontWeight: 'bold', color: '#0F172A' }}>
            {formatBytes(used)}
          </Text>
          <Text style={{ fontSize: 12, color: '#64748B', fontWeight: '500' }}>
            of {formatBytes(quota)}
          </Text>
        </View>

        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${storage.visualPercentage}%` }]} />
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
          <Text style={styles.storageSub}>
            {formatBytes(storage.remaining)} free space
          </Text>
          <TouchableOpacity onPress={() => router.push('/(tabs)/settings')}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: '#2563EB' }}>Manage →</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Recent Files */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Recent Documents</Text>
        {recentFiles.length === 0 ? (
          <Text style={styles.emptyText}>No files uploaded yet.</Text>
        ) : (
          recentFiles.map(file => (
            <TouchableOpacity
              key={file.id}
              style={styles.fileRow}
              onPress={() => router.push(`/preview/${file.id}`)}
            >
              <FileThumbnail
                file={file}
                imageStyle={styles.fileThumbnail}
                iconContainerStyle={styles.fileIcon}
              />
              <View style={styles.fileInfo}>
                <Text style={styles.fileName} numberOfLines={1}>{file.name}</Text>
                <Text style={styles.fileMeta}>{formatBytes(file.size)} • {file.category.toUpperCase()}</Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  void toggleStar(file.id, file.isStarred)
                    .then(() => {
                      Alert.alert('Success', file.isStarred ? 'Removed from starred files.' : 'Added to starred files.');
                    })
                    .catch(error => {
                      const message = error instanceof Error ? error.message : 'Could not update this file.';
                      Alert.alert('Update Failed', message);
                    });
                }}
              >
                <Ionicons
                  name={file.isStarred ? 'star' : 'star-outline'}
                  size={20}
                  color={file.isStarred ? '#F59E0B' : '#94A3B8'}
                />
              </TouchableOpacity>
            </TouchableOpacity>
          ))
        )}
      </View>

      {/* Starred Files */}
      {starredFiles.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Starred Files</Text>
          {starredFiles.map(file => (
            <TouchableOpacity
              key={file.id}
              style={styles.fileRow}
              onPress={() => router.push(`/preview/${file.id}`)}
            >
              <FileThumbnail
                file={file}
                imageStyle={styles.fileThumbnail}
                iconContainerStyle={styles.fileIcon}
                fallbackIconName="star"
                fallbackIconColor="#F59E0B"
              />
              <View style={styles.fileInfo}>
                <Text style={styles.fileName} numberOfLines={1}>{file.name}</Text>
                <Text style={styles.fileMeta}>{formatBytes(file.size)}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 40 },
  welcomeCard: {
    backgroundColor: '#2563EB',
    borderRadius: 24,
    padding: 20,
    marginBottom: 16,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginBottom: 10,
  },
  badgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  welcomeTitle: { color: '#FFFFFF', fontSize: 22, fontWeight: 'bold' },
  welcomeSub: { color: '#DBEAFE', fontSize: 13, marginTop: 4, lineHeight: 18 },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  actionBtnPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#1E40AF',
    paddingVertical: 10,
    borderRadius: 14,
  },
  actionBtnTextPrimary: { color: '#FFFFFF', fontSize: 12, fontWeight: 'bold' },
  actionBtnSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingVertical: 10,
    borderRadius: 14,
  },
  actionBtnTextSecondary: { color: '#FFFFFF', fontSize: 12, fontWeight: 'bold' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 20,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  cardTitle: { fontSize: 14, fontWeight: 'bold', color: '#0F172A' },
  cardMeta: { fontSize: 12, fontWeight: 'bold', color: '#2563EB' },
  storagePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  storagePillText: { fontSize: 11, fontWeight: '700', color: '#2563EB' },
  progressBar: {
    height: 10,
    borderRadius: 5,
    backgroundColor: '#F1F5F9',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  progressFill: { height: '100%', backgroundColor: '#2563EB', borderRadius: 5 },
  storageSub: { fontSize: 11, color: '#64748B', fontWeight: '500' },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#0F172A', marginBottom: 12 },
  emptyText: { fontSize: 12, color: '#94A3B8', textAlign: 'center', marginVertical: 20 },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 8,
    gap: 12,
  },
  fileIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileThumbnail: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  fileInfo: { flex: 1 },
  fileName: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  fileMeta: { fontSize: 11, color: '#64748B', marginTop: 2 },
  notifBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notifBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  notifBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: 'bold' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    marginBottom: 10,
  },
  modalTitle: { fontSize: 16, fontWeight: 'bold', color: '#0F172A' },
  modalCountBadge: {
    backgroundColor: '#DBEAFE',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  modalCountText: { color: '#1D4ED8', fontSize: 11, fontWeight: 'bold' },
  modalCloseBtn: { padding: 4 },
  notifItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
    gap: 12,
  },
  notifItemIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifItemTitle: { fontSize: 13, fontWeight: 'bold', color: '#0F172A' },
  notifItemSub: { fontSize: 11, color: '#64748B', marginTop: 2, lineHeight: 16 },
});
