import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';

const storageKey = 'devorbit-mobile.revision-push.v1';
const oneDay = 24 * 60 * 60 * 1000;
const getDevice = () => AsyncStorage.getItem(storageKey).then(value => JSON.parse(value || 'null'));
const canNotify = permissions => permissions.granted || permissions.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
let deviceQueue = Promise.resolve();

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({ handleNotification: async notification => {
    const isRevision = ['smart-revision', 'learning-plan', 'daily-briefing'].includes(notification.request.content.data?.kind);
    return { shouldShowBanner: isRevision, shouldShowList: isRevision, shouldPlaySound: isRevision, shouldSetBadge: false };
  } });
}

function updateDevice(task) {
  const next = deviceQueue.catch(() => {}).then(task);
  deviceQueue = next;
  return next;
}

async function saveDevice(api, owner, existing, devicePushToken) {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) throw new Error('The Expo project ID is missing from this build.');
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId, devicePushToken });
  if (existing?.owner === owner && existing.token !== token) {
    await api('/revision/device', { method: 'DELETE', data: { token: existing.token }, timeoutMs: 6000 });
  }
  await api('/revision/device', { method: 'PUT', data: { token }, timeoutMs: 6000 });
  await AsyncStorage.setItem(storageKey, JSON.stringify({ owner, token, refreshedAt: Date.now() }));
}

export function enableRevisionPush(api, owner) {
  return updateDevice(async () => {
    if (Platform.OS === 'web') throw new Error('Use the native DevOrbit app to enable push.');
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('smart-revision', { name: 'Daily revision', importance: Notifications.AndroidImportance.DEFAULT });
    }
    await registerPlanActions();
    const permissions = await Notifications.getPermissionsAsync();
    if (!canNotify(permissions) && !canNotify(await Notifications.requestPermissionsAsync())) {
      throw new Error('Allow notifications for DevOrbit in your device settings to enable push.');
    }
    await saveDevice(api, owner, await getDevice());
  });
}

async function removeDevice(api, current) {
  await api('/revision/device', { method: 'DELETE', data: { token: current.token }, timeoutMs: 6000 });
  await AsyncStorage.removeItem(storageKey);
}

export function disableRevisionPush(api, owner) {
  return updateDevice(async () => {
    const current = await getDevice();
    if (current && current.owner === owner) await removeDevice(api, current);
  });
}

export function useRevisionPushStatus(owner) {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let active = true;
    getDevice().then(device => { if (active) setEnabled(Boolean(device && device.owner === owner)); }).catch(() => {});
    return () => { active = false; };
  }, [owner]);
  return [enabled, setEnabled];
}

export function refreshRevisionPush(api, owner) {
  if (Platform.OS === 'web') return undefined;
  void registerPlanActions().catch(() => {});
  let running = false;
  const refresh = async devicePushToken => {
    if (running) return;
    running = true;
    try {
      await updateDevice(async () => {
        const current = await getDevice();
        if (!current || current.owner !== owner) return;
        if (!canNotify(await Notifications.getPermissionsAsync())) {
          await removeDevice(api, current);
        } else if (devicePushToken || Date.now() - current.refreshedAt >= oneDay) {
          await saveDevice(api, owner, current, devicePushToken);
        }
      });
    } catch { /* Try again the next time the app enters the foreground. */ }
    finally { running = false; }
  };
  const activity = AppState.addEventListener('change', status => { if (status === 'active') void refresh(); });
  const token = Notifications.addPushTokenListener(refresh);
  void refresh();
  return () => { activity.remove(); token.remove(); };
}

export function listenForRevisionPush(callback) {
  if (Platform.OS === 'web') return undefined;
  const handle = response => {
    const data = response?.notification.request.content.data;
    if (['smart-revision', 'learning-plan', 'daily-briefing'].includes(data?.kind)) {
      callback({ ...data, action: response.actionIdentifier });
      Notifications.clearLastNotificationResponse();
    }
  };
  const listener = Notifications.addNotificationResponseReceivedListener(handle);
  handle(Notifications.getLastNotificationResponse());
  return () => listener.remove();
}

async function registerPlanActions() {
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('daily-briefing', { name: 'Daily Tech Briefing', importance: Notifications.AndroidImportance.DEFAULT });
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('learning-plans', { name: 'Learning plans', importance: Notifications.AndroidImportance.DEFAULT });
  return Notifications.setNotificationCategoryAsync('learningPlan', [
    { identifier: 'snoozePlan', buttonTitle: 'In 15 min', options: { opensAppToForeground: true } },
    { identifier: 'skipPlan', buttonTitle: 'Skip today', options: { opensAppToForeground: true } },
  ]);
}
