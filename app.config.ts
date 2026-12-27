import type { ConfigContext, ExpoConfig } from 'expo/config'

import spanish from './languages/es.json'

/**
 * app.json is the app people use. APP_VARIANT=staging, set by the staging profile of eas.json,
 * makes another app beside it: its own name and identifier, so both fit on one phone.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const app = config as ExpoConfig
  if (process.env.APP_VARIANT !== 'staging') return app

  const name = `${app.name} Test`
  const id = `${app.ios?.bundleIdentifier ?? 'com.recuerda.app'}.staging`

  return {
    ...app,
    name,
    scheme: `${String(app.scheme)}-staging`,
    ios: { ...app.ios, bundleIdentifier: id },
    android: { ...app.android, package: id },
    locales: {
      ...app.locales,
      es: {
        ios: { ...spanish.ios, CFBundleDisplayName: name },
        android: { ...spanish.android, app_name: name },
      },
    },
  }
}
