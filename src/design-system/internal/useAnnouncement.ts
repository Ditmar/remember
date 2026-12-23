import { useEffect } from 'react'
import { AccessibilityInfo, Platform } from 'react-native'

/** iOS has no live regions, so new messages are announced by hand. */
export function useAnnouncement(message: string | undefined) {
  useEffect(() => {
    if (Platform.OS === 'ios' && message) AccessibilityInfo.announceForAccessibility(message)
  }, [message])
}
