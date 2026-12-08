import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFiles } from '../src/context/FileContext';
import { formatBytes } from '@cloudmind/shared';

export default function TrashScreen() {
  const { files, restoreFile, deleteFilePermanently } = useFiles();
  const trashedFiles = files.filter(f => f.isDeleted);

  const handleEmptyTrash = () => {
    Alert.alert('Empty Trash', 'Permanently remove all items from trash?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Empty Forever',
        style: 'destructive',
        onPress: async () => {
          try {
            for (const f of trashedFiles) {
              await deleteFilePermanently(f.id);
            }
            Alert.alert('Success', 'All items in trash permanently removed.');
          } catch (error) {
            const message = error instanceof Error ? error.message : 'Could not empty the trash.';
            Alert.alert('Delete Failed', message);
          }
        }
      }
    ]);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {trashedFiles.length > 0 && (
        <TouchableOpacity style={styles.emptyBtn} onPress={handleEmptyTrash}>
          <Ionicons name="trash" size={16} color="#FFFFFF" />
          <Text style={styles.emptyBtnText}>Empty Trash</Text>
        </TouchableOpacity>
      )}

      {trashedFiles.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="trash-outline" size={48} color="#CBD5E1" />
          <Text style={styles.emptyText}>Trash is empty</Text>
        </View>
      ) : (
        trashedFiles.map(file => (
          <View key={file.id} style={styles.fileRow}>
            <Ionicons name="document-text" size={20} color="#94A3B8" />
            <View style={{ flex: 1 }}>
              <Text style={styles.fileName} numberOfLines={1}>{file.name}</Text>
              <Text style={styles.fileMeta}>{formatBytes(file.size)}</Text>
            </View>
            <TouchableOpacity
              style={styles.restoreBtn}
              onPress={() => {
                void restoreFile(file.id)
                  .then(() => {
                    Alert.alert('Success', `"${file.name}" restored successfully.`);
                  })
                  .catch(error => {
                    const message = error instanceof Error ? error.message : 'Could not restore this file.';
                    Alert.alert('Restore Failed', message);
                  });
              }}
            >
              <Ionicons name="refresh" size={16} color="#16A34A" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.deleteBtn}
              onPress={() => {
                Alert.alert('Delete Permanently', `Delete "${file.name}" forever?`, [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: () => {
                      void deleteFilePermanently(file.id)
                        .then(() => {
                          Alert.alert('Success', `"${file.name}" permanently deleted.`);
                        })
                        .catch(error => {
                          const message = error instanceof Error ? error.message : 'Could not delete this file.';
                          Alert.alert('Delete Failed', message);
                        });
                    }
                  }
                ]);
              }}
            >
              <Ionicons name="trash" size={16} color="#DC2626" />
            </TouchableOpacity>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16 },
  center: { alignItems: 'center', justifyContent: 'center', marginTop: 80 },
  emptyText: { fontSize: 14, color: '#94A3B8', marginTop: 12 },
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#E11D48',
    paddingVertical: 12,
    borderRadius: 16,
    marginBottom: 16,
  },
  emptyBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: 'bold' },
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
  fileName: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  fileMeta: { fontSize: 11, color: '#64748B', marginTop: 2 },
  restoreBtn: { padding: 6, backgroundColor: '#DCFCE7', borderRadius: 8 },
  deleteBtn: { padding: 6, backgroundColor: '#FEE2E2', borderRadius: 8 },
});
