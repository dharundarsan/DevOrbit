import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

async function pickText(maxBytes = 1_000_000) {
  const picked = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const asset = picked.assets[0];
  const file = asset.file ?? new File(asset.uri);
  if (file.size > maxBytes) throw new Error(`Choose a file under ${Math.round(maxBytes / 1_000_000)} MB.`);
  const raw = await file.text();
  return { name: asset.name, text: raw.replace(/^\uFEFF/, '') };
}

export async function pickMarkdown() {
  const file = await pickText();
  if (!file) return null;
  if (!/\.(md|markdown)$/i.test(file.name)) throw new Error('Choose a Markdown file (.md or .markdown).');
  const heading = file.text.match(/^#\s+([^\r\n]+)\r?\n/);
  const title = (heading?.[1] || file.name.replace(/\.[^.]+$/, '')).trim();
  const body = file.text.slice(heading?.[0].length ?? 0).trim();
  if (title.length > 120 || body.length > 10000) throw new Error('Use a title up to 120 characters and a note up to 10,000 characters.');
  return { title, body };
}

export async function pickJSON(maxBytes) {
  const file = await pickText(maxBytes);
  if (!file) return null;
  try { return { name: file.name, data: JSON.parse(file.text) }; }
  catch { throw new Error('Choose a valid JSON or HAR file.'); }
}

export async function exportJSON(name, value) {
  const body = JSON.stringify(value, null, 2);
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return;
  }
  if (!await Sharing.isAvailableAsync()) throw new Error('File sharing is unavailable on this device.');
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(body);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' });
}
