import * as ImagePicker from 'expo-image-picker';

/**
 * Pick multiple images from library. Returns base64 data URIs.
 */
export async function pickImages(): Promise<string[]> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return [];
  const r = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'], base64: true, quality: 0.5, allowsMultipleSelection: true,
  });
  if (r.canceled) return [];
  return (r.assets || []).map((a) => `data:image/jpeg;base64,${a.base64}`);
}

/**
 * Take a single photo from camera. Returns base64 data URI or null.
 */
export async function takePhoto(): Promise<string | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) return null;
  const r = await ImagePicker.launchCameraAsync({ base64: true, quality: 0.5 });
  if (r.canceled || !r.assets?.[0]) return null;
  return `data:image/jpeg;base64,${r.assets[0].base64}`;
}

/**
 * Pick a single video from library. Returns base64 data URI or null.
 * NOTE: keeps quality low; base64 videos can grow large.
 */
export async function pickVideo(): Promise<string | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return null;
  const r = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['videos'], base64: true, videoMaxDuration: 30, quality: 0.4,
  });
  if (r.canceled || !r.assets?.[0]) return null;
  const a = r.assets[0];
  const mime = a.mimeType || 'video/mp4';
  return `data:${mime};base64,${a.base64}`;
}
