import Constants from 'expo-constants'
import * as Notifications from 'expo-notifications'
import { AndroidImportance, AndroidNotificationVisibility } from 'expo-notifications'
import { Linking, Platform } from 'react-native'
import type { AlertKey, Permission, Phone } from './alerts'

const CHANNEL = 'reminders'

// Also while the app is open: people may be looking at something else in it.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
})

/** The reminders of one's own memories happen on the phone: their text goes through no server. The ones the API sends come with `memoryId`. */
export const phone: Phone = {
  permission: async () => permissionOf(await Notifications.getPermissionsAsync()),

  async ask(channel) {
    // Android does not show the question until there is a channel.
    await prepareChannel(channel)
    return permissionOf(
      await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } }),
    )
  },

  openSettings: () => Linking.openSettings(),

  async scheduled() {
    const requests = await Notifications.getAllScheduledNotificationsAsync()
    return requests.map(({ identifier, content }) => ({
      ...keyOf(identifier, content.data),
      title: content.title ?? '',
      text: content.body ?? '',
      at: Number(content.data?.at),
    }))
  },

  async schedule({ id, owner, title, text, at }, channel) {
    await prepareChannel(channel)
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title, body: text, sound: true, data: { owner, at } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
    })
  },

  cancel: (id) => Notifications.cancelScheduledNotificationAsync(id),

  async address() {
    const projectId: unknown = Constants.expoConfig?.extra?.eas?.projectId
    if (typeof projectId !== 'string' || (Platform.OS !== 'ios' && Platform.OS !== 'android')) return null
    // It fails on simulators and without the keys of Apple or Google. The reminders of the phone work the same.
    const token = await Notifications.getExpoPushTokenAsync({ projectId }).catch(() => null)
    return token && { token: token.data, platform: Platform.OS }
  },

  async arrived() {
    const arrived = await Notifications.getPresentedNotificationsAsync()
    return arrived.map(({ request: { identifier, content } }) => ({
      ...keyOf(identifier, content.data),
      ...(content.data?.memoryId ? { id: identifier, isSent: true } : {}),
    }))
  },

  dismiss: (id) => Notifications.dismissNotificationAsync(id),

  onOpened(listener) {
    const tell = (response: Notifications.NotificationResponse | null) => {
      if (!response) return
      // Otherwise it would open the same memory again the next time.
      Notifications.clearLastNotificationResponse()
      if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return
      const { identifier, content } = response.notification.request
      listener(keyOf(identifier, content.data))
    }
    tell(Notifications.getLastNotificationResponse())
    const subscription = Notifications.addNotificationResponseReceivedListener(tell)
    return () => subscription.remove()
  },
}

function permissionOf({ granted, canAskAgain }: Notifications.NotificationPermissionsStatus): Permission {
  if (granted) return 'granted'
  return canAskAgain ? 'undecided' : 'blocked'
}

const keyOf = (id: string, data: Record<string, unknown> | null | undefined): AlertKey => ({
  id: typeof data?.memoryId === 'string' ? data.memoryId : id,
  owner: String(data?.owner ?? ''),
})

async function prepareChannel(name: string): Promise<void> {
  if (Platform.OS !== 'android') return
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name,
    importance: AndroidImportance.HIGH,
    // A locked phone hides the text if its owner chose to hide private things.
    lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
  })
}
