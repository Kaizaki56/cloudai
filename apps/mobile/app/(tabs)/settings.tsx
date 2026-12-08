import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { useFiles } from '../../src/context/FileContext';
import { formatBytes, getStorageUsage } from '@cloudmind/shared';

export default function SettingsScreen() {
  const router = useRouter();
  const { userProfile, logout } = useAuth();
  const { files } = useFiles();

  const activeFiles = files.filter(f => !f.isDeleted);
  const trashedFiles = files.filter(f => f.isDeleted);
  const computedUsed = activeFiles.reduce((acc, f) => acc + f.size, 0);
  const used = computedUsed > 0 ? computedUsed : (userProfile?.storageUsed || 0);
  const quota = userProfile?.storageQuota || 5 * 1024 * 1024 * 1024;
  const storage = getStorageUsage(used, quota);
  const percentage = storage.displayPercentage;

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to log out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log Out',
        style: 'destructive',
        onPress: () => {
          void logout().catch(error => {
            const message = error instanceof Error ? error.message : 'Could not sign out.';
            Alert.alert('Sign Out Failed', message);
          });
        }
      }
    ]);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Profile Card */}
      <View style={styles.card}>
        <View style={styles.profileRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {userProfile?.displayName ? userProfile.displayName.charAt(0).toUpperCase() : 'U'}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{userProfile?.displayName || 'Mobile User'}</Text>
            <Text style={styles.email}>{userProfile?.email || 'mobile@cloudmind.ai'}</Text>
          </View>
        </View>
      </View>

      {/* Storage Breakdown Card */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="cloud-outline" size={18} color="#2563EB" />
            <Text style={styles.cardTitle}>Storage Usage</Text>
          </View>
          <View style={styles.badgePill}>
            <Text style={styles.badgePillText}>{storage.displayPercentage} Used</Text>
          </View>
        </View>
        <Text style={styles.storageBig}>
          {formatBytes(used)} <Text style={styles.storageSub}>of {formatBytes(quota)}</Text>
        </Text>
        <View style={styles.progressBar}>
          <View style={[styles.progressFill, { width: `${storage.visualPercentage}%` }]} />
        </View>
        <Text style={styles.metaText}>
          {formatBytes(storage.remaining)} available for your Android device
        </Text>
      </View>

      {/* Shortcuts */}
      <View style={styles.card}>
        <TouchableOpacity
          style={styles.itemRow}
          onPress={() => router.push('/trash')}
        >
          <View style={styles.itemIconRose}>
            <Ionicons name="trash-outline" size={18} color="#E11D48" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.itemLabel}>Trash</Text>
            <Text style={styles.itemSub}>{trashedFiles.length} item(s) pending removal</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
        </TouchableOpacity>
      </View>

      {/* Sign Out Button */}
      <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
        <Ionicons name="log-out-outline" size={18} color="#E11D48" />
        <Text style={styles.logoutText}>Sign Out of CloudMind</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 40 },
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
  },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', fontSize: 18, fontWeight: 'bold' },
  name: { fontSize: 16, fontWeight: 'bold', color: '#0F172A' },
  email: { fontSize: 12, color: '#64748B', marginTop: 2 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  cardTitle: { fontSize: 13, fontWeight: 'bold', color: '#0F172A' },
  badgePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  badgePillText: { fontSize: 11, fontWeight: '700', color: '#2563EB' },
  storageBig: { fontSize: 20, fontWeight: 'bold', color: '#0F172A', marginBottom: 8 },
  storageSub: { fontSize: 12, fontWeight: 'normal', color: '#64748B' },
  progressBar: {
    height: 10,
    backgroundColor: '#F1F5F9',
    borderRadius: 5,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 8,
  },
  progressFill: { height: '100%', backgroundColor: '#2563EB', borderRadius: 5 },
  metaText: { fontSize: 11, color: '#64748B', fontWeight: '500' },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  itemIconRose: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#FFE4E6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemLabel: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  itemSub: { fontSize: 11, color: '#64748B', marginTop: 1 },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FECDD3',
    paddingVertical: 14,
    borderRadius: 18,
    marginTop: 10,
  },
  logoutText: { fontSize: 13, fontWeight: 'bold', color: '#E11D48' },
});
