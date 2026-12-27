/**
 * @jest-environment node
 */
import { execFileSync } from 'node:child_process'

// What the phones are asked for comes from several plugins, and one can take away what
// another one adds: read it as a build makes it.
function configOf(variant?: string) {
  const out = execFileSync('npx', ['expo', 'config', '--type', 'introspect', '--json'], {
    cwd: `${__dirname}/..`,
    env: { ...process.env, APP_VARIANT: variant ?? '', EXPO_NO_DOTENV: '1' },
    encoding: 'utf8',
  })
  return JSON.parse(out) as {
    ios: { infoPlist: Record<string, unknown> }
    android: { permissions?: string[]; blockedPermissions?: string[] }
  }
}

describe.each([undefined, 'staging'])('the permissions of the app %s', (variant) => {
  const config = configOf(variant)

  it('let Android use the microphone, the camera and the reminders', () => {
    expect(config.android.permissions).toEqual(
      expect.arrayContaining(['android.permission.RECORD_AUDIO', 'android.permission.SCHEDULE_EXACT_ALARM']),
    )
    expect(config.android.blockedPermissions ?? []).not.toContain('android.permission.RECORD_AUDIO')
    expect(config.android.blockedPermissions ?? []).not.toContain('android.permission.CAMERA')
  })

  it('tell iOS why it uses the microphone, the voice, the camera and the photos', () => {
    for (const key of [
      'NSMicrophoneUsageDescription',
      'NSSpeechRecognitionUsageDescription',
      'NSCameraUsageDescription',
      'NSPhotoLibraryUsageDescription',
    ]) {
      expect(config.ios.infoPlist[key]).toEqual(expect.stringMatching(/^Recuerda /))
    }
  })
})
