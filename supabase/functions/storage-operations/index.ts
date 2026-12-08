import { createClient } from 'npm:@supabase/supabase-js@2';
import { createRemoteJWKSet, jwtVerify } from 'npm:jose@5';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, x-supabase-api-version, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const bucketName = 'user-files';
const maxFileSizeBytes = 100 * 1024 * 1024;
const validFileId = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);

const firebaseProjectId = Deno.env.get('FIREBASE_PROJECT_ID');
const firebaseKeys = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

const jsonResponse = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });

const getStringField = (fields: Record<string, { stringValue?: string }> | undefined, key: string) =>
  fields?.[key]?.stringValue;

const getFileDocument = async (projectId: string, fileId: string, idToken: string) =>
  fetch(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/files/${encodeURIComponent(fileId)}`,
    { headers: { Authorization: `Bearer ${idToken}` } }
  );

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed.' }, 405);
  if (!firebaseProjectId) {
    console.error('FIREBASE_PROJECT_ID is not configured.');
    return jsonResponse({ error: 'Storage service is not configured.' }, 500);
  }

  const authorization = request.headers.get('Authorization') || '';
  const idToken = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!idToken) return jsonResponse({ error: 'Sign in before using file storage.' }, 401);

  let userId: string;
  try {
    const { payload } = await jwtVerify(idToken, firebaseKeys, {
      issuer: `https://securetoken.google.com/${firebaseProjectId}`,
      audience: firebaseProjectId,
      algorithms: ['RS256']
    });
    if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
      return jsonResponse({ error: 'Invalid authentication token.' }, 401);
    }
    userId = payload.sub;
  } catch (error) {
    console.warn('Firebase ID token verification failed:', error);
    return jsonResponse({ error: 'Sign in again before using file storage.' }, 401);
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid request body.' }, 400);
  }

  const action = body.action;
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  let serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!serviceRoleKey) {
    const secretKeys = Deno.env.get('SUPABASE_SECRET_KEYS');
    if (secretKeys) {
      try {
        const parsedKeys = JSON.parse(secretKeys) as Record<string, unknown>;
        if (typeof parsedKeys.default === 'string') serviceRoleKey = parsedKeys.default;
      } catch (error) {
        console.error('Could not read the injected Supabase secret keys:', error);
        return jsonResponse({ error: 'Storage service is not configured.' }, 500);
      }
    }
  }
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('Supabase service credentials are not available to the Edge Function.');
    return jsonResponse({ error: 'Storage service is not configured.' }, 500);
  }
  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  try {
    if (action === 'create-upload') {
      const { fileId, fileName, mimeType, size } = body;
      if (!validFileId(fileId) || typeof fileName !== 'string' ||
          typeof mimeType !== 'string' || mimeType.length > 255 ||
          typeof size !== 'number' || !Number.isFinite(size) ||
          size < 0 || size > maxFileSizeBytes) {
        return jsonResponse({ error: 'Invalid file metadata or file exceeds 100 MB.' }, 400);
      }
      const safeName = fileName.trim().replace(/[\\/\x00-\x1f]/g, '_').slice(0, 180);
      if (!safeName) return jsonResponse({ error: 'File name is required.' }, 400);

      const existingFile = await getFileDocument(firebaseProjectId, fileId, idToken);
      if (existingFile.status === 200) {
        return jsonResponse({ error: 'This file ID is already in use.' }, 409);
      }
      // Firestore rules may deny or error on reads of a missing document; createSignedUploadUrl(upsert: false) still prevents overwrites.
      if (existingFile.status !== 404 && existingFile.status !== 403) {
        console.warn('Firestore upload check returned unexpected status:', existingFile.status, await existingFile.text());
      }

      const path = `${userId}/${fileId}/${safeName}`;
      const { data, error } = await supabase.storage
        .from(bucketName)
        .createSignedUploadUrl(path, { upsert: false });
      if (error || !data?.token) {
        console.error('Could not create Supabase signed upload URL:', error);
        return jsonResponse({ error: 'Could not prepare the file upload.' }, 500);
      }
      return jsonResponse({ path, token: data.token });
    }

    if (action === 'create-download' || action === 'delete-file') {
      const fileId = body.fileId;
      if (!validFileId(fileId)) return jsonResponse({ error: 'Invalid file ID.' }, 400);

      let ownerId: string | undefined;
      let storagePath: string | undefined;
      let fileName = typeof body.fileName === 'string' && body.fileName.trim() ? body.fileName.trim() : 'download';
      let isDeleted = false;

      const requestedPath = typeof body.storagePath === 'string' ? body.storagePath : undefined;
      const reqParts = requestedPath?.split('/');
      const isVerifiedOwnerPath = Boolean(
        requestedPath &&
        reqParts?.length === 3 &&
        reqParts[0] === userId &&
        reqParts[1] === fileId &&
        reqParts[2].length > 0
      );

      if (isVerifiedOwnerPath) {
        ownerId = userId;
        storagePath = requestedPath;
      } else {
        const fileResponse = await getFileDocument(firebaseProjectId, fileId, idToken);
        if (!fileResponse.ok) {
          if (fileResponse.status === 404) return jsonResponse({ error: 'File not found.' }, 404);
          if (fileResponse.status === 403 || fileResponse.status === 401) {
            return jsonResponse({ error: 'You do not have access to this file.' }, 403);
          }
          if (fileResponse.status === 429) {
            return jsonResponse({ error: 'Firestore quota temporarily exceeded. Please try again later.' }, 429);
          }
          console.error('Firestore file lookup failed:', fileResponse.status, await fileResponse.text());
          return jsonResponse({ error: 'Could not verify file access.' }, 502);
        }

        const document = await fileResponse.json();
        const fields = document.fields as Record<string, { stringValue?: string; booleanValue?: boolean }> | undefined;
        ownerId = getStringField(fields, 'ownerId');
        storagePath = getStringField(fields, 'storagePath');
        const storageProvider = getStringField(fields, 'storageProvider');
        isDeleted = fields?.isDeleted?.booleanValue === true;
        fileName = getStringField(fields, 'name') || fileName;
        const pathParts = storagePath?.split('/');
        const validPath = typeof storagePath === 'string' &&
          pathParts?.length === 3 &&
          pathParts[0] === ownerId &&
          pathParts[1] === fileId &&
          pathParts[2].length > 0;

        if (storageProvider !== 'supabase' || !validPath || !ownerId) {
          return jsonResponse({ error: 'This file is not stored in Supabase.' }, 400);
        }
      }

      if (action === 'create-download') {
        if (isDeleted) return jsonResponse({ error: 'This file is in Trash.' }, 403);
        const isInline = body.inline === true;
        const { data, error } = await supabase.storage
          .from(bucketName)
          .createSignedUrl(storagePath!, 60 * 60, isInline ? undefined : { download: fileName });
        if (error || !data?.signedUrl) {
          console.error(`Could not create Supabase download URL for ${fileId}:`, error);
          return jsonResponse({ error: 'Could not prepare the file download.' }, 500);
        }
        return jsonResponse({ url: data.signedUrl });
      }

      if (ownerId !== userId || (!isVerifiedOwnerPath && !isDeleted)) {
        return jsonResponse({ error: 'Only the owner can permanently delete a trashed file.' }, 403);
      }
      const { error } = await supabase.storage.from(bucketName).remove([storagePath!]);
      if (error) {
        console.error(`Could not remove Supabase object for ${fileId}:`, error);
        return jsonResponse({ error: 'Could not permanently delete the stored file.' }, 500);
      }
      return jsonResponse({ success: true });
    }

    if (action === 'cleanup-upload') {
      const path = body.path;
      if (typeof path !== 'string' || path.length > 1024) {
        return jsonResponse({ error: 'Invalid upload path.' }, 400);
      }
      const pathParts = path.split('/');
      if (pathParts.length !== 3 || pathParts[0] !== userId ||
          !validFileId(pathParts[1]) || pathParts[2].length === 0) {
        return jsonResponse({ error: 'Invalid upload path.' }, 403);
      }
      const fileResponse = await getFileDocument(firebaseProjectId, pathParts[1], idToken);
      if (fileResponse.status === 200) {
        return jsonResponse({ error: 'The upload is already attached to a file.' }, 409);
      }
      if (fileResponse.status !== 404) {
        console.error('Firestore upload cleanup check failed:', fileResponse.status, await fileResponse.text());
        return jsonResponse({ error: 'Could not verify the incomplete upload.' }, 502);
      }
      const { error } = await supabase.storage.from(bucketName).remove([path]);
      if (error) {
        console.error('Could not clean up unclaimed Supabase upload:', error);
        return jsonResponse({ error: 'Could not clean up the incomplete upload.' }, 500);
      }
      return jsonResponse({ success: true });
    }

    return jsonResponse({ error: 'Unknown storage operation.' }, 400);
  } catch (error) {
    console.error('Storage operation failed:', error);
    return jsonResponse({ error: 'The storage operation failed.' }, 500);
  }
});
