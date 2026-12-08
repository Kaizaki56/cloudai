import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFiles } from '../../src/context/FileContext';
import { functions, isFirebaseConfigured } from '../../src/lib/firebase';
import { httpsCallable } from 'firebase/functions';
import { formatBytes, formatDate } from '@cloudmind/shared';

export default function AiScreen() {
  const { files, getFileDownloadUrl } = useFiles();
  const [selectedFileId, setSelectedFileId] = useState<string>('');
  const [question, setQuestion] = useState('');
  const [aiOutput, setAiOutput] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const activeFiles = files.filter(f => !f.isDeleted);
  const selectedFile = activeFiles.find(f => f.id === selectedFileId);

  const buildLocalMobileReply = async (
    file: typeof activeFiles[number],
    action: 'summarize' | 'qna' | 'outline' | 'notes',
    qText?: string
  ): Promise<string> => {
    const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
    let textSnippet = '';
    try {
      const isText = file.category === 'code' || /\.(txt|md|json|csv|log|js|ts|py)$/i.test(file.name) || file.mimeType?.startsWith('text/');
      if (isText) {
        const url = await getFileDownloadUrl(file);
        if (url) {
          const res = await fetch(url);
          if (res.ok) textSnippet = (await res.text()).slice(0, 12000);
        }
      }
    } catch {}

    const summaryText = textSnippet
      ? textSnippet.replace(/\s+/g, ' ').trim().slice(0, 260)
      : file.aiSummary || `${file.category.toUpperCase()} file "${cleanName}" (${formatBytes(file.size)})`;

    if (action === 'summarize') {
      return `Executive Summary: ${file.name}\n\n${summaryText}\n\n• Type: ${file.category.toUpperCase()}\n• Size: ${formatBytes(file.size)}\n• Updated: ${formatDate(file.updatedAt)}`;
    }
    if (action === 'outline') {
      return `Outline: ${file.name}\n\n1. Overview (${file.category.toUpperCase()}, ${formatBytes(file.size)})\n2. Core Focus: ${cleanName}\n3. Updated: ${formatDate(file.updatedAt)}`;
    }
    if (action === 'notes') {
      return `Study Notes: ${file.name}\n\n• Key Focus: ${summaryText}\n• Tags: ${(file.aiTags?.length ? file.aiTags : [file.category, cleanName]).join(', ')}`;
    }
    if (textSnippet && qText) {
      const terms = qText.toLowerCase().split(/\s+/).filter(w => w.length > 2);
      const match = textSnippet.split(/\r?\n/).find(line => terms.some(t => line.toLowerCase().includes(t)));
      if (match) return `Found in ${file.name}:\n\n"${match.trim().slice(0, 240)}"`;
    }
    return `${file.name}\n\n${summaryText}\n\nSize: ${formatBytes(file.size)} • Updated: ${formatDate(file.updatedAt)}`;
  };

  const handleRunAction = async (action: 'summarize' | 'qna' | 'outline' | 'notes') => {
    if (!selectedFile) {
      Alert.alert('Selection Required', 'Please select a document first.');
      return;
    }
    if (action === 'qna' && !question.trim()) {
      Alert.alert('Question Required', 'Enter a question about this document.');
      return;
    }

    setIsLoading(true);
    setAiOutput('');
    try {
      if (isFirebaseConfigured) {
        try {
          const aiAssistant = httpsCallable<
            { fileId: string; action: string; question?: string },
            { response: string }
          >(functions, 'aiDocumentAssistant');
          const result = await aiAssistant({
            fileId: selectedFile.id,
            action: action === 'notes' ? 'study_notes' : action,
            ...(action === 'qna' ? { question: question.trim() } : {})
          });
          if (result?.data?.response) {
            setAiOutput(result.data.response);
            setIsLoading(false);
            return;
          }
        } catch {
          // Fall back seamlessly to local content analysis
        }
      }

      const reply = await buildLocalMobileReply(selectedFile, action, question.trim());
      setAiOutput(reply);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The AI request failed.';
      Alert.alert('AI Request Failed', message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header Banner */}
      <View style={styles.banner}>
        <Ionicons name="sparkles" size={24} color="#FBBF24" />
        <View style={{ flex: 1 }}>
          <Text style={styles.bannerTitle}>CloudMind Mobile AI</Text>
          <Text style={styles.bannerSub}>Analyze and summarize documents right from your phone.</Text>
        </View>
      </View>

      {/* Target File Picker */}
      <View style={styles.section}>
        <Text style={styles.label}>Select Document to Inspect:</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizontalScroll}>
          {activeFiles.map(file => {
            const isSelected = file.id === selectedFileId;
            return (
              <TouchableOpacity
                key={file.id}
                onPress={() => setSelectedFileId(file.id)}
                style={[styles.pill, isSelected && styles.pillSelected]}
              >
                <Ionicons
                  name={file.category === 'pdf' ? 'document-text' : 'document'}
                  size={14}
                  color={isSelected ? '#FFFFFF' : '#2563EB'}
                />
                <Text style={[styles.pillText, isSelected && styles.pillTextSelected]} numberOfLines={1}>
                  {file.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Action Buttons */}
      <View style={styles.actionGrid}>
        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => handleRunAction('summarize')}
          disabled={isLoading}
        >
          <Ionicons name="document-text-outline" size={20} color="#2563EB" />
          <Text style={styles.actionCardText}>Summarize</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => handleRunAction('outline')}
          disabled={isLoading}
        >
          <Ionicons name="list-outline" size={20} color="#6366F1" />
          <Text style={styles.actionCardText}>Outline</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => handleRunAction('notes')}
          disabled={isLoading}
        >
          <Ionicons name="book-outline" size={20} color="#0D9488" />
          <Text style={styles.actionCardText}>Study Notes</Text>
        </TouchableOpacity>
      </View>

      {/* Q&A Input */}
      <View style={styles.section}>
        <Text style={styles.label}>Ask Question About Selected File:</Text>
        <View style={styles.inputRow}>
          <TextInput
            style={[styles.input, { color: '#0F172A' }]}
            placeholder="e.g. What is the main conclusion?"
            placeholderTextColor="#94A3B8"
            cursorColor="#2563EB"
            selectionColor="#93C5FD"
            keyboardAppearance="light"
            value={question}
            onChangeText={setQuestion}
          />
          <TouchableOpacity
            style={styles.sendBtn}
            onPress={() => handleRunAction('qna')}
            disabled={isLoading || !question.trim()}
          >
            <Ionicons name="send" size={16} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Loading Indicator */}
      {isLoading && (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="small" color="#2563EB" />
          <Text style={styles.loadingText}>CloudMind AI is processing...</Text>
        </View>
      )}

      {/* Output Card */}
      {aiOutput ? (
        <View style={styles.outputCard}>
          <View style={styles.outputHeader}>
            <Ionicons name="sparkles" size={16} color="#2563EB" />
            <Text style={styles.outputTitle}>AI Analysis</Text>
          </View>
          <Text style={styles.outputText}>{aiOutput}</Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 40 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#1E293B',
    borderRadius: 20,
    padding: 16,
    marginBottom: 20,
  },
  bannerTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: 'bold' },
  bannerSub: { color: '#94A3B8', fontSize: 11, marginTop: 2 },
  section: { marginBottom: 16 },
  label: { fontSize: 12, fontWeight: 'bold', color: '#475569', marginBottom: 8 },
  horizontalScroll: { flexDirection: 'row' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    maxWidth: 200,
  },
  pillSelected: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  pillText: { fontSize: 11, fontWeight: '600', color: '#2563EB' },
  pillTextSelected: { color: '#FFFFFF' },
  actionGrid: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  actionCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    paddingVertical: 14,
    gap: 6,
  },
  actionCardText: { fontSize: 11, fontWeight: 'bold', color: '#0F172A' },
  inputRow: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 12,
    color: '#0F172A',
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingBox: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 16, alignSelf: 'center' },
  loadingText: { fontSize: 12, color: '#64748B' },
  outputCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 20,
    padding: 16,
    marginTop: 10,
  },
  outputHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  outputTitle: { fontSize: 13, fontWeight: 'bold', color: '#2563EB' },
  outputText: { fontSize: 12, color: '#334155', lineHeight: 18 },
});
