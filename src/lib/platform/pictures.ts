import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

/** What someone picked in a picture chooser: a built-in one, or a small square photo. */
export type PictureChoice = { kind: "preset"; preset: number } | { kind: "photo"; file: File; preview: string };

/** Puts a photo in the signed-in account's own folder and returns the value to store. */
export async function uploadAvatar(supabase: SupabaseClient<Database>, file: File): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  const account = data.session?.user.id;
  if (!account) return null;
  const extension = file.type === "image/webp" ? "webp" : file.type === "image/png" ? "png" : "jpg";
  // A new name each time, so nobody keeps seeing the old picture from their cache.
  const path = `${account}/photo-${Date.now().toString(36)}.${extension}`;
  const { error } = await supabase.storage.from("avatars").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
  return error ? null : `avatars/${path}`;
}

/** Clears a photo that was replaced. A leftover file is harmless, so a failure stays quiet. */
export async function removeAvatar(supabase: SupabaseClient<Database>, stored: string | null | undefined) {
  if (stored?.startsWith("avatars/")) await supabase.storage.from("avatars").remove([stored.slice("avatars/".length)]).catch(() => undefined);
}

/** Saves the picture on a waiting access request. False when it didn't work. */
export async function saveRequestPicture(supabase: SupabaseClient<Database>, choice: PictureChoice, before?: string | null): Promise<boolean> {
  const value = choice.kind === "preset" ? `preset:${choice.preset}` : await uploadAvatar(supabase, choice.file);
  if (!value) return false;
  const { error } = await supabase.rpc("access_request_set_avatar", { p_avatar: value });
  if (error) {
    if (choice.kind === "photo") await removeAvatar(supabase, value);
    return false;
  }
  await removeAvatar(supabase, before);
  return true;
}

/** Saves the picture of the signed-in colleague. False when it didn't work. */
export async function savePicture(supabase: SupabaseClient<Database>, choice: PictureChoice, before?: string | null): Promise<boolean> {
  const value = choice.kind === "preset" ? `preset:${choice.preset}` : await uploadAvatar(supabase, choice.file);
  if (!value) return false;
  const { error } = await supabase.rpc("set_my_avatar", { p_avatar: value });
  await removeAvatar(supabase, error ? value : before);
  return !error;
}
