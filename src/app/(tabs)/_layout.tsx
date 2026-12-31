import { Tabs } from 'expo-router/js-tabs'

/** Each screen draws the navigation bar of the design system. Tabs only keep the four of them alive. */
export default function TabsLayout() {
  return (
    <Tabs tabBar={() => null} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="memories" />
      <Tabs.Screen name="search" />
      <Tabs.Screen name="settings" />
    </Tabs>
  )
}
