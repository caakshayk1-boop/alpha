import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') throw new Error('Notification permission is available in the native app.');
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('renewly-digest', { name: 'Renewal digest', importance: Notifications.AndroidImportance.DEFAULT });
  const result = await Notifications.requestPermissionsAsync();
  return result.granted;
}
// Scheduling intentionally requires the durable backend digest service. Permission is not delivery.
