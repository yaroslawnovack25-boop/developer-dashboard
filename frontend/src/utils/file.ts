/**
 * Read a file URI as base64 (without data: prefix).
 * Works on both native and web.
 */
export async function readFileAsBase64(uri: string): Promise<string> {
  const res = await fetch(uri);
  const blob = await res.blob();
  return await new Promise<string>((resolve, reject) => {
    const rd = new FileReader();
    rd.onloadend = () => {
      const s = String(rd.result || '');
      const idx = s.indexOf(',');
      resolve(idx >= 0 ? s.slice(idx + 1) : s);
    };
    rd.onerror = () => reject(rd.error);
    rd.readAsDataURL(blob);
  });
}
