import { getSupabaseClient } from '@/lib/supabase';

export async function invokeStorageFunction<TResponse>(
  idToken: string,
  payload: Record<string, unknown>
): Promise<TResponse> {
  const { data, error } = await getSupabaseClient().functions.invoke<TResponse>(
    'storage-operations',
    {
      body: payload,
      headers: { Authorization: `Bearer ${idToken}` }
    }
  );
  if (error) {
    const context = error.context;
    if (context instanceof Response) {
      const responseBody = await context.text();
      let detail = responseBody;
      try {
        const parsed = JSON.parse(responseBody) as { error?: unknown; message?: unknown };
        if (typeof parsed.error === 'string') detail = parsed.error;
        else if (typeof parsed.message === 'string') detail = parsed.message;
      } catch {
        // Keep a plain-text gateway error visible when the response is not JSON.
      }
      const suffix = detail ? `: ${detail.slice(0, 500)}` : '';
      throw new Error(`Storage service returned HTTP ${context.status}${suffix}`);
    }
    throw new Error(`Could not reach the storage service: ${error.message}`);
  }
  if (data === null) throw new Error('Storage service returned an empty response.');
  return data;
}
