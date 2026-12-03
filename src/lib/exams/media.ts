import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { EXAM_MEDIA_BUCKET } from "./types";

/** Signed URLs of exam photos, keyed by their path in exam-media. */
export async function signExamImages(supabase: SupabaseClient<Database>, paths: string[], seconds = 3600) {
  const urls: Record<string, string> = {};
  if (!paths.length) return urls;
  const { data } = await supabase.storage.from(EXAM_MEDIA_BUCKET).createSignedUrls([...new Set(paths)], seconds);
  for (const s of data ?? []) if (s.path && s.signedUrl) urls[s.path] = s.signedUrl;
  return urls;
}
