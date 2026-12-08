import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useFiles } from '../../src/context/FileContext';
import { FileThumbnail } from '../../src/components/FileThumbnail';
import { formatBytes } from '@cloudmind/shared';

export default function FilesScreen() {
  const router = useRouter();
  const {
    files,
    folders,
    currentFolderId,
    setCurrentFolderId,
    createFolder,
    pickAndUploadDocument,
    pickAndUploadMedia,
    trashFile,
    toggleStar
  } = useFiles();

  const [search, setSearch] = useState('');
  const [isFolderModalVisible, setFolderModalVisible] = useState(false);
  const [folderName, setFolderName] = useState('');

  let displayFiles = files.filter(f => !f.isDeleted && f.folderId === currentFolderId);
  const displayFolders = folders.filter(f => !f.isDeleted && f.parentFolderId === currentFolderId);

  if (search.trim()) {
    displayFiles = displayFiles.filter(f => f.name.toLowerCase().includes(search.toLowerCase()));
  }

  const handleCreateFolder = () => {
    setFolderName('');
    setFolderModalVisible(true);
  };

  const handleSaveFolder = async () => {
    if (!folderName.trim()) {
      Alert.alert('Folder name required', 'Enter a name for the new folder.');
      return;
    }
    try {
      await createFolder(folderName);
      setFolderModalVisible(false);
      Alert.alert('Success', `Folder "${folderName.trim()}" created successfully.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not create the folder.';
      Alert.alert('Folder Creation Failed', message);
    }
  };

  return (
    <View style={styles.container}>
      {/* Top Search & Actions */}
      <View style={styles.topBar}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={16} color="#94A3B8" />
          <TextInput
            style={[styles.searchInput, { color: '#0F172A' }]}
            placeholder="Search documents..."
            placeholderTextColor="#94A3B8"
            cursorColor="#2563EB"
            selectionColor="#93C5FD"
            keyboardAppearance="light"
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={() => {
              if (search.trim()) {
                Alert.alert(
                  'Search Results',
                  `Found ${displayFiles.length} file${displayFiles.length === 1 ? '' : 's'} and ${displayFolders.length} folder${displayFolders.length === 1 ? '' : 's'} matching "${search.trim()}".`
                );
              }
            }}
          />
        </View>
        <TouchableOpacity style={styles.iconBtn} onPress={handleCreateFolder}>
          <Ionicons name="folder-outline" size={20} color="#2563EB" />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => {
            void pickAndUploadDocument().catch(error => {
              const message = error instanceof Error ? error.message : 'Could not upload the selected file.';
              Alert.alert('Upload Failed', message);
            });
          }}
        >
          <Ionicons name="cloud-upload-outline" size={20} color="#2563EB" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Breadcrumb back if inside folder */}
        {currentFolderId && (
          <TouchableOpacity
            style={styles.backBreadcrumb}
            onPress={() => setCurrentFolderId(null)}
          >
            <Ionicons name="arrow-back" size={16} color="#2563EB" />
            <Text style={styles.backBreadcrumbText}>Back to Root Files</Text>
          </TouchableOpacity>
        )}

        {/* Folders List */}
        {displayFolders.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Folders</Text>
            <View style={styles.folderGrid}>
              {displayFolders.map(folder => (
                <TouchableOpacity
                  key={folder.id}
                  style={styles.folderCard}
                  onPress={() => setCurrentFolderId(folder.id)}
                >
                  <Ionicons name="folder" size={24} color="#6366F1" />
                  <Text style={styles.folderName} numberOfLines={1}>{folder.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Files List */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Files ({displayFiles.length})</Text>
          {displayFiles.length === 0 ? (
            <Text style={styles.emptyText}>No files in this folder.</Text>
          ) : (
            displayFiles.map(file => (
              <View
                key={file.id}
                style={styles.fileRow}
              >
                <TouchableOpacity
                  style={styles.fileMain}
                  onPress={() => router.push(`/preview/${file.id}`)}
                >
                  <FileThumbnail
                    file={file}
                    imageStyle={styles.fileThumbnail}
                    iconContainerStyle={styles.fileIcon}
                  />
                  <View style={styles.fileInfo}>
                    <Text style={styles.fileName} numberOfLines={1}>{file.name}</Text>
                    <Text style={styles.fileMeta}>{formatBytes(file.size)}</Text>
                  </View>
                </TouchableOpacity>
                <TouchableOpacity
                  accessibilityLabel={file.isStarred ? 'Unstar file' : 'Star file'}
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
                <TouchableOpacity
                  accessibilityLabel="Move file to trash"
                  onPress={() => {
                    Alert.alert('Move to Trash', `Move "${file.name}" to trash?`, [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Move to Trash',
                        style: 'destructive',
                        onPress: () => {
                          void trashFile(file.id)
                            .then(() => {
                              Alert.alert('Success', `"${file.name}" moved to trash.`);
                            })
                            .catch(error => {
                              const message = error instanceof Error ? error.message : 'Could not move this file to trash.';
                              Alert.alert('Delete Failed', message);
                            });
                        }
                      }
                    ]);
                  }}
                >
                  <Ionicons name="trash-outline" size={19} color="#E11D48" />
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <Modal
        visible={isFolderModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setFolderModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Create folder</Text>
            <TextInput
              style={[styles.folderInput, { color: '#0F172A' }]}
              placeholder="Folder name"
              placeholderTextColor="#94A3B8"
              cursorColor="#2563EB"
              selectionColor="#93C5FD"
              keyboardAppearance="light"
              value={folderName}
              onChangeText={setFolderName}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={() => void handleSaveFolder()}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => setFolderModalVisible(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.createButton} onPress={() => void handleSaveFolder()}>
                <Text style={styles.createButtonText}>Create</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 10,
    height: 40,
    gap: 6,
  },
  searchInput: { flex: 1, fontSize: 13, color: '#0F172A' },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { padding: 16, paddingBottom: 40 },
  backBreadcrumb: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 16,
  },
  backBreadcrumbText: { fontSize: 13, fontWeight: '600', color: '#2563EB' },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 15, fontWeight: 'bold', color: '#0F172A', marginBottom: 10 },
  folderGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  folderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 12,
    width: '48%',
    gap: 10,
  },
  folderName: { fontSize: 12, fontWeight: '600', color: '#0F172A', flex: 1 },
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
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileThumbnail: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  fileInfo: { flex: 1 },
  fileMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  fileName: { fontSize: 13, fontWeight: '600', color: '#0F172A' },
  fileMeta: { fontSize: 11, color: '#64748B', marginTop: 2 },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
  },
  modalTitle: { fontSize: 17, fontWeight: 'bold', color: '#0F172A', marginBottom: 14 },
  folderInput: {
    height: 46,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    color: '#0F172A',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 20,
    marginTop: 18,
  },
  cancelText: { color: '#64748B', fontWeight: '600' },
  createButton: { backgroundColor: '#2563EB', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10 },
  createButtonText: { color: '#FFFFFF', fontWeight: '700' },
});
