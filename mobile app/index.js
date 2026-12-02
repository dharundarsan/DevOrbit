import 'react-native-url-polyfill/auto';
import '@expo/metro-runtime';
import { registerRootComponent } from 'expo';
import { Platform } from 'react-native';
import { digest, getRandomValues, randomUUID } from 'expo-crypto';
import { encode as encodeBase64 } from 'base-64';
import 'fast-text-encoding';
import App from './src/App';

if (Platform.OS !== 'web') {
  // Supabase Auth uses these Web Crypto operations to generate an S256 PKCE challenge.
  globalThis.crypto ??= {};
  globalThis.crypto.randomUUID ??= randomUUID;
  globalThis.crypto.getRandomValues ??= getRandomValues;
  globalThis.crypto.subtle ??= { digest };
  globalThis.btoa ??= encodeBase64;
}

// The shared reducer clones workspace objects loaded from JSON.
globalThis.structuredClone ??= value => JSON.parse(JSON.stringify(value));
URL.parse ??= (input, base) => {
  try { return new URL(input, base); }
  catch { return null; }
};

registerRootComponent(App);
