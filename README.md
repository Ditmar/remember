# Recuerda

An app to remember things in your own words: save a memory as you would say it, and find it later by asking about it.

This repository has the app for iOS, Android and the web, made with [Expo](https://expo.dev) SDK 58, React Native and TypeScript. It needs the API of [bff-remember](https://github.com/Ditmar/bff-remember).

## Run it

You need Node 24 (`nvm use` reads `.nvmrc`), and the API running on the same computer, on port 3333. Its README explains how.

```bash
npm install
npm start
```

- **On the web:** press `w`, or run `npm run web`. The API only accepts `http://localhost:8081` unless you add another address to its `WEB_ORIGINS`.
- **On a phone, with Expo Go:** run `npx expo start --go`, install a version of Expo Go that supports SDK 58 and scan the code in the terminal, with the phone and the computer on the same network. An iPhone also asks for the same Expo account in Expo Go and on the computer (`npx expo login`). Expo Go has no voice: the microphone does not appear.
- **On a phone, with everything:** install the development app once (see below) and run `npm start`.
- **In a simulator:** press `i` (needs Xcode) or `a` (needs Android Studio).

### The development app

It is Recuerda itself, with its own notifications and the microphone, and it loads the code from your computer. It has to be made again only when a library with native code is added.

- **Android:** `npm run build:android:dev` makes it on the servers of Expo, with a free account, and gives a link to install it. With Android Studio, `npx expo run:android` makes it on your computer.
- **iPhone:** `npx expo run:ios` for the simulator (needs Xcode and CocoaPods). A real iPhone also needs an Apple account.

To sign in while developing, use any email: the API prints the code in its terminal.

In development the app looks for the API on the computer that serves it, so a phone finds it too. To use another one, copy `.env.example` to `.env.local` and set `EXPO_PUBLIC_API_URL`. A published app needs it, with `https://`; without it, the app only shows that it is not set up.

### The app to try out

`npm run build:android` makes an APK that works on its own, with the API in production (the `preview` profile of `eas.json`), and gives a link to install it on any Android phone.

`npm run build:ios` does the same for an iPhone. It needs a paid Apple Developer account, and each iPhone has to be added first with `npm run ios:device`; one that is added later needs a new build. `npm run build:ios:dev` makes the development app for an iPhone.

### The app in the stores

The `production` profile makes the app for the stores, with the API in production. Expo keeps the build numbers and adds one to each build; the version people see is `version` in `app.json`.

- **iPhone:** `npm run store:ios` makes it and sends it to App Store Connect, where it reaches TestFlight.
- **Android:** `npm run store:android` makes an `.aab`. Upload the first one by hand in the Google Play Console; after that, `npm run submit:android` sends the latest, with a Google service account key.

### Staging and releases

The `staging` profile makes **Recuerda Test**: another app beside Recuerda, with its own identifier (`com.recuerda.app.staging`), that talks to the staging API (`app.config.ts` changes `app.json` when `APP_VARIANT=staging`). `npm run staging:android` and `npm run staging:ios` make it from your computer.

GitHub Actions has three workflows, run by hand from the Actions tab. Each one checks the code first.

- **Release** asks EAS to make the app and ends in a few minutes: follow the build on expo.dev or in the Expo app. Choose `staging` or `production`, and Android, iOS or both. With **Send**, EAS sends a production build to the stores when it is ready.
- **Release and wait** does the same, and waits until the build is ready to show the result.
- Both can raise the version people see with **bump** (`patch` 0.1.0 → 0.1.1, `minor` → 0.2.0, `major` → 1.0.0): `.github/scripts/version.mjs` writes it in `app.json`, `package.json` and `package-lock.json`, the workflow commits it with the tag `v0.2.0` and builds that commit. A version made for staging is a pre-release on GitHub, and the latest release once it goes to production: try it on staging with a bump, then release it to production with `none`. The build number is EAS's, which adds one to every build.
- **Hotfix** sends new JavaScript to the apps already installed, with EAS Update and without the stores: they get it when they open, and use it the next time. It only reaches builds with the same native code (`runtimeVersion` follows a fingerprint of it), so a change to `app.json` or to a library with native code needs a release. `npx eas-cli update:rollback` undoes it.

They need:

- `EXPO_TOKEN` in the secrets of the repository: an access token from expo.dev.
- One build of each profile and phone from your computer, so that EAS keeps its credentials; the workflows cannot ask for them.
- Optionally, a GitHub environment called `production` with reviewers, so that someone approves it.

## Check it

```bash
npm run typecheck
npm run lint
npm test
npm run test:zones      # the dates, in six time zones
npx expo-doctor
EXPO_PUBLIC_API_URL=https://api.example.com npx expo export
```

## What it does

Sign in with a code sent by email; save, edit and delete memories, with a person, a place and up to 4 photos if you want; mark them as pending, with or without a date; check off the items of their list; see what is pending in a list or in a calendar; get a reminder on the phone when the time comes; search by asking; say it instead of writing it; choose the theme; sign out or delete the account.

Not built yet:

- **Exporting your memories**, and **using the app without a connection**. Without one, what you write is kept as a draft and you save it later.
- The app icon, the splash image and the identifiers to publish it.

## Structure

```
src/
  app/              Routes (Expo Router). They only choose a screen.
  features/         The screens, by topic: account, home, memories, search, settings.
  ui/               What the screens share: messages, navigation, the current time.
  domain/           Rules about memories, drafts and dates. No React and no network.
  api/              The client of the API. The only place that uses fetch.
  session/          Who is signed in, and the tokens.
  reminders/        The notifications of the phone. Only phone.ts knows the library.
  flags/            Which features are on. The API decides.
  language/         The language people use, and everything the app says in English and in Spanish.
  voice/            Turns the voice into text. Only recognizer.ts knows the library.
  contacts/         Opens the form of the phone to add a contact. Only editor.ts knows the library.
  photos/           Takes, chooses and prepares the photos. Only photos.ts and read.ts know the libraries.
  storage/          What is kept on the device, behind one small interface.
  services.ts       Puts the pieces together. To change the storage or the API, start here.
  config.ts         The address of the API.
  catalogue/        The component catalogue, for development.
  design-system/    Tokens, theme, icons and components.
tests/
```

Good to know before changing something:

- **Memories are never saved twice.** The id is made in the app when a draft starts, and trying again uses the same one.
- **Edits send only what changed**, with the `updatedAt` of the version they come from. If it changed on another device, the person chooses, and nothing that was written is lost.
- **Drafts are written to the device with every change.** They belong to one account: they survive an expired session, and are removed on signing out.
- **When a session ends, everything on its way is cancelled** and what was loaded is forgotten, so the next account never sees it.
- **Days are counted in the time zone of the device**, on the calendar, because some have 23 or 25 hours.
- **The app speaks the language of the phone**: Spanish on a phone in Spanish, English on any other one, unless another is chosen in Settings. Dates, the 12 or 24-hour clock and the first day of the week follow the phone. The words are in `src/language/words/`: `en.ts` gives the shape and `es.ts` must have every one of them, or the app does not compile. The components of the design system receive theirs through `LocaleProvider`. The questions of iOS for the microphone are in `languages/es.json`.
- **Each memory is saved with its language** (`es`, `en`…): the one of the phone, or the one chosen in Settings (`src/language/`). The API reads each memory in it when searching by words, so "llave" finds "llaves". Changing the text sends the language again; changing only a detail or the date does not.

### Where the tokens are kept

On iOS and Android, in the Keychain and the Keystore (`expo-secure-store`). A browser has no place that is safe from scripts running on the page, so on the web they are in `sessionStorage`: each tab has its own session, and closing it ends it. If the web version becomes important, the safer option is a cookie that scripts cannot read, which needs changes in the API.

Drafts and the theme are in the normal storage of the device, which is not encrypted. In a browser, a draft stays there until the person signs out or saves it.

### Feature flags

The API says which features are on (`GET /v1/flags`), so they change in the published app without a new version. `src/flags/flags.ts` has the ones this app knows, with the value to use until the API answers. They are asked for when the app opens and when it comes back, and the last answer is kept for when there is no connection.

To add one, define it in the API (its README explains how), add it to `defaults`, and use it:

```tsx
const enabled = useFlag('yourFlag')      // in a screen, and it follows the changes
if (flags.isOn('yourFlag')) { … }        // anywhere else
```

A flag only hides things in the app: what must not be done has to be refused by the API.

- **`suggestions`:** when it is on, saving a memory also sends the region of the phone (`BO`), and the app may offer to do something with it (see *Contacts* and *Lists*). The form also offers lists and dates without a time (see *Lists*). An API from before them answers 400: update the API first.
- **`mentionedDates`:** when it is on, saving a memory also sends the date in its words, and asking about a day brings all its memories (see *Dates in the words*). Until the API says so, it is off: an API from before it answers 400.
- **`emailVerification`:** when it is off, signing in only asks for the email. If the API still wants a code for that account, the app asks for it.

### Reminders

The phone schedules them itself (`expo-notifications`), so they arrive without a connection and the text never goes through a notification server. The app compares what is scheduled with what is pending when it opens, when it comes back and after every change, and puts right only what differs.

- **Without a time**, a date warns at 9:00 that day, in the time zone of the phone (`alertTime` in `src/domain/memory.ts`). The app says so under the date, and also when nine has already passed and there will be no reminder.
- **Permission** is asked for when the first memory with a date is saved, never before.
- **Other devices:** a phone finds out about what changed elsewhere when Recuerda is opened on it. Until then, something done on another device can still ring. Solving that needs push notifications sent by the API.
- **Sixty at a time**, the soonest first, because iOS keeps no more than 64. The rest are scheduled as the app is used.
- **Accounts:** signing out or deleting the account removes them all. An expired session keeps them, like the drafts, until someone signs in.
- **Android** may deliver them some minutes late from version 14, unless the person allows exact alarms in its settings.
- **The web** has none: a browser cannot warn anyone once the page is closed.

### Voice

The phone turns the voice into text (`expo-speech-recognition`) and the text goes to the same field where people write, so it can be corrected before saving. The recording is never kept and never reaches our API.

- **On the phone if it can:** it tries that first, which works without a connection. If the phone does not have the language, Google or Apple does it, and then the audio goes to them.
- **Language:** the same one the memories are written in. If the phone does not have the variant of the country, it uses the closest one of the same language.
- **The microphone stops** when the person stops speaking, writes, saves, changes screen or leaves the app.
- **Without it** (Expo Go, the web, or a phone with no such service) the button does not appear.

### Photos

Up to 4 per memory, taken with the camera or chosen from the gallery. They only appear when the API has somewhere to keep them: the `photos` flag.

- **Smaller before sending:** at most 1600 pixels on the longest side, as a JPEG. That also leaves out where the photo was taken.
- **They are sent when the memory is saved**, one at a time, each with an id made in the app: if the connection fails, saving again does not send any of them twice. Removing one in the form only removes it on saving.
- **The draft keeps them** while they are not saved. If the phone cleared one in the meantime, the memory is saved without it, and the app says so.
- Choosing from the gallery needs no permission. The camera asks for it the first time.

They need native code: make the development app, or the APK, again.

### Contacts

With the `suggestions` flag on, the API may answer a new memory such as "Charly's number is 75732654" with a contact to save. The app then shows a card, in the place of the form that was just saved, before going back to the start.

- **Only a suggestion:** the name and the number can be corrected, and dismissing it takes one tap. The memory is already saved, and nothing here changes it.
- **The form is the one of the phone** (`expo-contacts`), and it opens only when *Save contact* is pressed, with exactly what the card shows. Recuerda never reads the contacts nor writes them by itself.
- **Permissions:** Android needs none, so `app.json` blocks the ones that the library adds. The app does not ask on an iPhone either; if iOS does, it shows the text of `app.json` and `languages/es.json`.
- **It only says that it was saved if the phone says so.** Most Android phones do not, so there the app asks people if they did.
- **It lives only in memory:** not in the draft, the storage or the logs. Closing the app forgets it.
- **What it does not understand is ignored** (`src/api/suggestions.ts`): saving never fails because of it. To add a type of suggestion, add it there and in `src/domain/suggestions.ts`, and give it a card in `src/features/suggestions/`.
- **Without it** (the web, or a development app made before it was added) nothing is offered.

It needs native code: make the development app, or the APK, again.

### Lists

A memory can have a list of things to check off, up to 50. They are checked off in the memory itself, and written, corrected and removed in its form. They cannot be dragged to change their order.

- **Offered after saving:** with that flag on, the API may answer "Mañana comprar pan, leche y huevos" with a list. A card shows its items and the date of the words, both to be corrected, and says when the phone will warn. Nothing changes until *Save list* is pressed, and it is saved once even if an answer gets lost (`src/features/suggestions/saveChecklist.ts`).
- **New ones** need the `suggestions` flag. Those that a memory already has can always be seen, checked off and changed.
- **Checking one off** goes to the API at once, one after another, and does not complete the to-do. Items are not found by searching.
- **Changed on two devices:** *Save mine* puts together what each one did, item by item (`mergeChecklists`).
- **An API from before lists** sends no `checklist`. Then the app neither offers them nor sends anything of them, because it would refuse the whole memory.

### Dates without a time

With the same flag, a date can be left without a time with the switch *At a certain time*. It is saved as the last millisecond of the day on the phone with `hasTime: false`, so it is not overdue until the day ends. After travelling to another time zone it may fall on another day.

### The calendar of what is pending

In *My memories › Pending*, the calendar marks the days with something overdue, for today or to come, and shows below what the chosen day has and what has no date. It uses the same list, so it loads all its pages: with only some of them, a busy day could look free. The arrows to change month are not in the Figma file.

The form no longer offers an item, as in the design, but a memory that already has one still shows it and it can be changed.

### Dates in the words

When someone writes "mañana a las 3" or "next friday", the form offers that date under the text: *Add the date: Tomorrow · 3:00 PM*. Pressing it opens the calendar on that day, to confirm it or choose another, and the memory becomes pending with that date. If only the day was written, it gets 9:00 or the next free hour or, with the `suggestions` flag on, no time. It is never applied by itself, because the guess can be wrong ("en la mañana" is the morning, not tomorrow), and the text is never changed.

- **On the phone**, without AI and without sending anything: [chrono-node](https://github.com/wanasit/chrono) in Spanish and English, with fixes of its own for Spanish in `src/domain/mentionedDate.ts` ("pasado mañana", "por la noche", "a las 3" in the afternoon, a day and its time apart).
- **From when it was written:** "mañana" in a memory saved last week was a week ago, so editing it offers nothing unless its words change.
- The form only offers dates to come, and only in Spanish and English: other languages offer nothing.
- **As people type:** "manana", "maniana", "man;ana" (the ñ of an English keyboard) and "pasado maniana" are read the same.

**With the `assistedSave` flag on, an AI fills in the rest.** *Save memory* first asks `POST /v1/memories/context` for the person, place, item, date and time, and whether it is something to do. It only fills in what was left empty, saves, and says what it added with a button to review it. If the API can't read the text in 10 seconds, the memory is saved as it was written. With the flag off, nothing is asked. It is only for new memories (`src/domain/context.ts`).

**With the `series` flag on, a reminder can repeat** on some days of the week, until a day: with *Repeat* under the date, by asking the assistant, or when `assistedSave` reads it in the words. It is one memory whose date is the next one, and *Mark as done* goes on to the one after it. The phone schedules the next 30 that the API sends, up to 60 alerts among all memories, and more each time the app is opened. With the flag off no new ones are offered, and those that exist can still be changed (`src/domain/repeat.ts`).

**The date is kept even if nobody presses anything.** With the `mentionedDates` flag on, `findNoteDate` reads the date when the memory is saved, also a day that has passed ("ayer pagué la luz"), and it is sent as `mentionedDate`. It makes no to-do and no reminder. It is worked out again when the text changes, always from the moment the words were written. If something fails, the memory is saved without it. When in doubt there is no date: "todos los lunes", "en marzo" and "a las 5" have none.

**In the search**, `findAskedDay` finds the day or days of a question: "¿qué tengo que hacer mañana?", "what do I have on Monday?", "¿qué hice ayer?", "esta semana", "el fin de semana".

- Everything of those days comes by date, not by words: to-dos can be checked off, and the rest can be opened. "Pasado mañana tengo que ir al doctor", saved the day before, is there; an old "mañana tengo que pagar la luz" is not.
- If the question asks nothing else, nothing is searched, so Voyage isn't called. If there is nothing, it says so.
- If something is left ("¿mañana tengo doctor?"), it is searched too, without the words of the date. When in doubt, it is searched.
- The results show the date of each memory as a real day, because its "mañana" is no longer tomorrow.
- With the flag off, the day only brings its to-dos and the whole question is searched, as before.

## Design system

Open the **component catalogue** from Settings, or at `/catalogue`: every component in every state, with a switch for light, dark and system. It only exists in development.

Import everything from `@/design-system`. Two lint rules protect it: no raw colours outside `tokens/`, and no imports from inside `design-system/`.

```tsx
import { makeStyles, Text } from '@/design-system'
import { View } from 'react-native'

export function Example() {
  const styles = useStyles()
  return (
    <View style={styles.box}>
      <Text variant="section">Recent</Text>
    </View>
  )
}

const useStyles = makeStyles(({ colors, spacing, radii }) => ({
  box: { padding: spacing[16], borderRadius: radii.card, backgroundColor: colors.surface },
}))
```

- Colours are named by what they are for (`surface`, `muted`, `danger`), and each one has a light and a dark value.
- `useTheme()` gives the current values. `useThemePreference()` reads and changes the preference: `light`, `dark` or `system`.

To add a component:

1. Create `src/design-system/components/<Name>/<Name>.tsx`. It receives data and callbacks through props; it does not fetch or navigate.
2. Style it with `makeStyles` and the tokens. If a value is missing, add it to `tokens/` and to the design in Figma.
3. Make it accessible: a role, a name and its state; at least 48 × 48 to press (`Touchable` adds the pressed look and the keyboard focus); never only a colour to say something; room for large text.
4. Export it in `src/design-system/index.ts`.
5. Show all its states in `src/catalogue/Catalogue.tsx`, and look at it in light, dark and with large text.
6. Test what it does in `tests/`. New pairs of text and background go in `tests/contrast.test.ts`.
