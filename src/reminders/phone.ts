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

/** Everything happens on the phone: no text goes through any server of notifications. */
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

  async arrived() {
    const arrived = await Notifications.getPresentedNotificationsAsync()
    return arrived.map(({ request }) => keyOf(request.identifier, request.content.data))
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
  id,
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
