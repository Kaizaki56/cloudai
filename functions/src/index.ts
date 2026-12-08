import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import { createClient } from '@supabase/supabase-js';

admin.initializeApp();
const db = admin.firestore();

const getSupabaseAdmin = () => {
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    throw new functions.https.HttpsError(
      'failed-precondition',
      'Supabase storage is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.'
    );
  }
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
};

const STORAGE_BUCKET = 'user-files';
const SUPABASE_STORAGE_SECRETS = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'];

const generateGeminiContent = async (prompt: string): Promise<string> => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new functions.https.HttpsError(
      'failed-precondition',
      'AI is not configured. Set the GEMINI_API_KEY Cloud Functions secret.'
    );
  }

  const response = await fetch(
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.3, maxOutputTokens: 1000 }
      })
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    console.error('Gemini API request failed:', response.status, errorText);
    throw new functions.https.HttpsError(
      'internal',
      `Gemini AI request failed with status ${response.status}.`
    );
  }

  const result = await response.json() as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = result.candidates?.[0]?.content?.parts
    ?.map(part => part.text || '')
    .join('')
    .trim();

  if (!text) {
    throw new functions.https.HttpsError('internal', 'Gemini returned an empty response.');
  }
  return text;
};

const readStoredFile = async (fileData: FirebaseFirestore.DocumentData): Promise<Buffer> => {
  if (fileData.storageProvider === 'supabase') {
    const { data, error } = await getSupabaseAdmin()
      .storage
      .from(STORAGE_BUCKET)
      .download(fileData.storagePath);
    if (error || !data) {
      throw new Error(`Supabase file read failed: ${error?.message || 'empty response'}`);
    }
    return Buffer.from(await data.arrayBuffer());
  }

  const [bytes] = await admin.storage().bucket().file(fileData.storagePath).download();
  return bytes;
};

/**
 * 1. AI Assistant Callable Function
 * Handles Summarization, Q&A, Tag Extraction, Outlines, Explanations, etc.
 */
export const aiDocumentAssistant = functions.runWith({
  secrets: ['GEMINI_API_KEY', ...SUPABASE_STORAGE_SECRETS]
}).https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError(
      'unauthenticated',
      'You must be signed in to use the CloudMind AI Assistant.'
    );
  }

  const { fileId, action, question, customPrompt, targetFileId } = data;
  const userId = context.auth.uid;

  if (!fileId) {
    throw new functions.https.HttpsError('invalid-argument', 'File ID is required.');
  }

  // 1. Verify file exists and caller has read access
  const fileDoc = await db.collection('files').doc(fileId).get();
  if (!fileDoc.exists) {
    throw new functions.https.HttpsError('not-found', 'File not found.');
  }

  const fileData = fileDoc.data()!;
  const hasAccess =
    fileData.ownerId === userId ||
    (Array.isArray(fileData.sharedWith) && fileData.sharedWith.includes(userId)) ||
    (context.auth.token.role === 'admin');

  if (!hasAccess) {
    throw new functions.https.HttpsError(
      'permission-denied',
      'You do not have permission to access this document.'
    );
  }

  // Fetch optional target file for comparison
  let targetFileContent = '';
  let targetFileName = '';
  if (action === 'compare' && targetFileId) {
    const targetDoc = await db.collection('files').doc(targetFileId).get();
    if (targetDoc.exists) {
      const tData = targetDoc.data()!;
      const targetHasAccess =
        tData.ownerId === userId ||
        (Array.isArray(tData.sharedWith) && tData.sharedWith.includes(userId)) ||
        (context.auth.token.role === 'admin');
      if (!targetHasAccess) {
        throw new functions.https.HttpsError(
          'permission-denied',
          'You do not have permission to access the comparison document.'
        );
      }
      targetFileName = tData.name;
      try {
        const bytes = await readStoredFile(tData);
        targetFileContent = bytes.toString('utf-8', 0, 8000).replace(/[^\x20-\x7E\t\r\n]/g, ' ');
      } catch (error) {
        console.error(`Could not read comparison file ${targetFileId}:`, error);
        throw new functions.https.HttpsError(
          'failed-precondition',
          'Could not read the comparison document from storage.'
        );
      }
    } else {
      throw new functions.https.HttpsError('not-found', 'Comparison file not found.');
    }
  }

  // 2. Fetch file content for text-based or PDF files (server-side from Cloud Storage)
  let documentText = '';
  try {
    const fileContent = await readStoredFile(fileData);

    if (fileData.mimeType.includes('text') || fileData.name.endsWith('.txt') || fileData.mimeType.includes('json')) {
      documentText = fileContent.toString('utf-8');
    } else {
      // For binary files (PDFs, docs), extract readable text or snippet up to safe prompt length
      documentText = fileContent.toString('utf-8', 0, Math.min(fileContent.length, 12000));
      // Clean non-printable characters for prompt safety
      documentText = documentText.replace(/[^\x20-\x7E\t\r\n]/g, ' ');
    }
  } catch (error) {
    console.error(`Could not read storage content for file ${fileId}:`, error);
    throw new functions.https.HttpsError(
      'failed-precondition',
      'Could not read the document from storage.'
    );
  }

  // Truncate document text to avoid token limits
  const safeText = documentText.slice(0, 8000);

  let userPrompt = 'You are CloudMind AI, an intelligent cloud document assistant. Provide clear, accurate, and structured insights.\n\n';

  switch (action) {
    case 'summarize':
      userPrompt += `Please provide a concise, structured executive summary with key takeaways of the following document named "${fileData.name}":\n\n${safeText}`;
      break;
    case 'qna':
      userPrompt += `Answer the following question about the document "${fileData.name}":\nQuestion: ${question || customPrompt}\n\nDocument excerpt:\n${safeText}`;
      break;
    case 'extract_tags':
      userPrompt += `Extract 5-8 relevant comma-separated tags or keywords for the document "${fileData.name}" based on its content:\n${safeText}`;
      break;
    case 'explain':
      userPrompt += `Explain this document ("${fileData.name}") in simple, easy-to-understand terms for a general audience:\n\n${safeText}`;
      break;
    case 'outline':
      userPrompt += `Generate a hierarchical outline with bullet points for this document ("${fileData.name}"):\n\n${safeText}`;
      break;
    case 'study_notes':
      userPrompt += `Create high-yield study notes with key concepts, definitions, and review questions from this document ("${fileData.name}"):\n\n${safeText}`;
      break;
    case 'compare':
      userPrompt += `Compare document 1 ("${fileData.name}") with document 2 ("${targetFileName || 'Second Document'}"):\n\nDocument 1:\n${safeText}\n\nDocument 2:\n${targetFileContent || 'None'}`;
      break;
    default:
      userPrompt += `${customPrompt || 'Analyze this document'}:\n\n${safeText}`;
  }

  let aiResponseText: string;
  try {
    aiResponseText = await generateGeminiContent(userPrompt);
  } catch (error) {
    if (error instanceof functions.https.HttpsError) throw error;
    console.error('Gemini API request error:', error);
    throw new functions.https.HttpsError('internal', 'Gemini AI request failed.');
  }

  // 4. Save to aiHistory collection
  await db.collection('aiHistory').add({
    userId,
    fileId,
    fileName: fileData.name,
    prompt: question || customPrompt || action,
    response: aiResponseText,
    createdAt: Date.now()
  });

  // 5. If summarizing or tag extraction, cache summary / tags on file document
  if (action === 'summarize') {
    await db.collection('files').doc(fileId).update({
      aiSummary: aiResponseText,
      updatedAt: Date.now()
    });
  } else if (action === 'extract_tags') {
    const tags = aiResponseText.split(',').map((t: string) => t.trim().toLowerCase()).filter((t: string) => t.length > 0);
    await db.collection('files').doc(fileId).update({
      aiTags: tags,
      updatedAt: Date.now()
    });
  }

  return {
    success: true,
    fileId,
    action,
    response: aiResponseText
  };
});

/**
 * 2. AI Semantic Natural Language Search Callable Function
 */
export const aiSemanticSearch = functions.runWith({ secrets: ['GEMINI_API_KEY'] }).https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'Authentication required.');
  }

  const { query } = data;
  const userId = context.auth.uid;

  if (!query || typeof query !== 'string') {
    throw new functions.https.HttpsError('invalid-argument', 'Search query is required.');
  }

  // Fetch active files owned by or shared with user
  const userFilesSnapshot = await db.collection('files')
    .where('ownerId', '==', userId)
    .where('isDeleted', '==', false)
    .limit(100)
    .get();

  const fileRecords = userFilesSnapshot.docs.map(fileDoc => ({
    id: fileDoc.id,
    data: fileDoc.data()
  }));
  const searchDocuments = fileRecords.map(({ id, data: file }) => {
    return {
      id,
      name: file.name,
      category: file.category,
      aiTags: Array.isArray(file.aiTags) ? file.aiTags : [],
      aiSummary: typeof file.aiSummary === 'string' ? file.aiSummary.slice(0, 500) : ''
    };
  });
  const prompt = `Find the files most relevant to this natural-language query. Return only valid JSON in the form {"fileIds":["id1","id2"]}. Do not invent IDs. Return at most 10 IDs and return an empty array if none are relevant.\n\nQuery: ${query}\n\nFiles:\n${JSON.stringify(searchDocuments)}`;
  let fileIds: string[];
  try {
    const responseText = await generateGeminiContent(prompt);
    const jsonText = responseText.replace(/^```(?:json)?\s*|\s*```$/g, '');
    const result = JSON.parse(jsonText) as { fileIds?: unknown };
    if (!Array.isArray(result.fileIds) || !result.fileIds.every(id => typeof id === 'string')) {
      throw new Error('Gemini returned an invalid search result.');
    }
    fileIds = result.fileIds;
  } catch (error) {
    if (error instanceof functions.https.HttpsError) throw error;
    console.error('Gemini semantic search failed:', error);
    throw new functions.https.HttpsError('internal', 'AI search returned an invalid response. Please try again.');
  }
  const filesById = new Map(fileRecords.map(file => [file.id, file.data]));
  const matchedFiles = fileIds
    .filter((id, index) => fileIds.indexOf(id) === index && filesById.has(id))
    .slice(0, 10)
    .map(id => ({ ...filesById.get(id), id }));

  return {
    query,
    results: matchedFiles
  };
});

/**
 * 3. Secure File Sharing by Recipient Email
 */
export const shareFileByEmail = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'Authentication required.');
  }

  const { fileId, targetEmail, permission } = data;
  const ownerId = context.auth.uid;
  const ownerEmail = context.auth.token.email || 'Unknown';

  if (!fileId || !targetEmail) {
    throw new functions.https.HttpsError('invalid-argument', 'File ID and target email are required.');
  }

  // Check file ownership
  const fileRef = db.collection('files').doc(fileId);
  const fileDoc = await fileRef.get();
  if (!fileDoc.exists) {
    throw new functions.https.HttpsError('not-found', 'File not found.');
  }

  const fileData = fileDoc.data()!;
  if (fileData.ownerId !== ownerId) {
    throw new functions.https.HttpsError('permission-denied', 'Only file owners can manage sharing.');
  }

  // Find recipient user by email
  const userSnapshot = await db.collection('users')
    .where('email', '==', targetEmail.toLowerCase().trim())
    .limit(1)
    .get();

  if (userSnapshot.empty) {
    throw new functions.https.HttpsError('not-found', `No registered user found with email "${targetEmail}".`);
  }

  const recipientUserDoc = userSnapshot.docs[0];
  const recipientUid = recipientUserDoc.id;

  if (recipientUid === ownerId) {
    throw new functions.https.HttpsError('invalid-argument', 'Cannot share a file with yourself.');
  }

  // Create or update share document
  const shareId = `${fileId}_${recipientUid}`;
  await db.collection('shares').doc(shareId).set({
    id: shareId,
    fileId,
    fileName: fileData.name,
    fileMimeType: fileData.mimeType,
    fileSize: fileData.size,
    ownerId,
    ownerEmail,
    sharedWithId: recipientUid,
    sharedWithEmail: targetEmail.toLowerCase().trim(),
    permission: permission || 'viewer',
    createdAt: Date.now()
  });

  // Update file document sharedWith array and permissions map
  await fileRef.update({
    sharedWith: admin.firestore.FieldValue.arrayUnion(recipientUid),
    sharedWithEmails: admin.firestore.FieldValue.arrayUnion(targetEmail.toLowerCase().trim()),
    [`sharedPermissions.${recipientUid}`]: permission || 'viewer',
    updatedAt: Date.now()
  });

  // Create notification for recipient
  await db.collection('notifications').add({
    userId: recipientUid,
    title: 'New File Shared with You',
    message: `${ownerEmail} shared "${fileData.name}" with you (${permission || 'viewer'} access).`,
    read: false,
    type: 'share',
    fileId,
    createdAt: Date.now()
  });

  return {
    success: true,
    shareId,
    recipientEmail: targetEmail
  };
});

/**
 * 4. Revoke Share Access
 */
export const revokeFileShare = functions.https.onCall(async (data, context) => {
  if (!context.auth) {
    throw new functions.https.HttpsError('unauthenticated', 'Authentication required.');
  }

  const { fileId, targetUserId } = data;
  const ownerId = context.auth.uid;

  const fileRef = db.collection('files').doc(fileId);
  const fileDoc = await fileRef.get();
  if (!fileDoc.exists || fileDoc.data()?.ownerId !== ownerId) {
    throw new functions.https.HttpsError('permission-denied', 'Unauthorized.');
  }

  const shareId = `${fileId}_${targetUserId}`;
  await db.collection('shares').doc(shareId).delete();

  await fileRef.update({
    sharedWith: admin.firestore.FieldValue.arrayRemove(targetUserId),
    [`sharedPermissions.${targetUserId}`]: admin.firestore.FieldValue.delete(),
    updatedAt: Date.now()
  });

  return { success: true };
});

/**
 * 5. Background Trigger: Sync user storage quota on file creation
 */
export const onFileCreated = functions.firestore
  .document('files/{fileId}')
  .onCreate(async (snap, context) => {
    const fileData = snap.data();
    if (!fileData || !fileData.ownerId || !fileData.size) return;

    const userRef = db.collection('users').doc(fileData.ownerId);
    await userRef.update({
      storageUsed: admin.firestore.FieldValue.increment(fileData.size)
    });

    // Log activity
    await db.collection('activityLogs').add({
      userId: fileData.ownerId,
      userEmail: fileData.ownerEmail || 'Unknown',
      action: 'upload',
      fileId: context.params.fileId,
      fileName: fileData.name,
      createdAt: Date.now()
    });
  });

/**
 * 6. Background Trigger: Sync user storage quota on file deletion
 */
export const onFileDeleted = functions.firestore
  .document('files/{fileId}')
  .onDelete(async (snap, context) => {
    const fileData = snap.data();
    if (!fileData || !fileData.ownerId || !fileData.size) return;

    const userRef = db.collection('users').doc(fileData.ownerId);
    await userRef.update({
      storageUsed: admin.firestore.FieldValue.increment(-fileData.size)
    });

    // Delete associated shares
    const sharesSnapshot = await db.collection('shares').where('fileId', '==', context.params.fileId).get();
    const batch = db.batch();
    sharesSnapshot.docs.forEach(doc => batch.delete(doc.ref));
    await batch.commit();
  });
