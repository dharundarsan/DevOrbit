import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export async function pickJSON(maxBytes = 1_000_000) {
  const picked = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const asset = picked.assets[0];
  const file = asset.file ?? new File(asset.uri);
  if (file.size > maxBytes) throw new Error(`Choose a file under ${Math.round(maxBytes / 1_000_000)} MB.`);
  const raw = await file.text();
  try { return { name: asset.name, data: JSON.parse(raw.replace(/^\uFEFF/, '')) }; }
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
