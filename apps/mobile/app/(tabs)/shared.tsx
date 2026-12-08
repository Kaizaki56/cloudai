import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFiles } from '../../src/context/FileContext';
import { useRouter } from 'expo-router';

export default function SharedScreen() {
  const router = useRouter();
  const { sharedFiles } = useFiles();

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Ionicons name="people" size={24} color="#6366F1" />
        <Text style={styles.headerTitle}>Shared Documents</Text>
      </View>

      {sharedFiles.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="share-social-outline" size={48} color="#CBD5E1" />
          <Text style={styles.emptyTitle}>No shared files</Text>
          <Text style={styles.emptySub}>
            Files shared with your registered email will appear automatically here.
          </Text>
        </View>
      ) : (
        sharedFiles.map(item => (
          <TouchableOpacity
            key={item.id}
            style={styles.row}
            onPress={() => router.push(`/preview/${item.fileId}`)}
          >
            <Ionicons name="document-text" size={20} color="#2563EB" />
            <View style={styles.info}>
              <Text style={styles.name}>{item.fileName}</Text>
              <Text style={styles.meta}>From {item.ownerEmail} • {item.permission.toUpperCase()}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
          </TouchableOpacity>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#0F172A' },
  emptyContainer: { alignItems: 'center', justifyContent: 'center', marginTop: 60, paddingHorizontal: 30 },
  emptyTitle: { fontSize: 16, fontWeight: 'bold', color: '#64748B', marginTop: 12 },
  emptySub: { fontSize: 12, color: '#94A3B8', textAlign: 'center', marginTop: 4, lineHeight: 18 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 8,
    gap: 12,
  },
  info: { flex: 1 },
  name: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  meta: { fontSize: 11, color: '#64748B', marginTop: 2 },
});
