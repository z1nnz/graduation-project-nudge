# Graduation Project Nudge

Nudge is a graduation project for self-discipline: tasks, focus sessions,
health data, study rooms and a small pixel-art town where friends keep each
other going. It has a Flutter app, a Web companion and a Firebase backend.

## Project Name

- Chinese: 畢業專題 Nudge
- English: Graduation Project Nudge
- Repository: `graduation-project-nudge`

## What is in this repository

| Part | Folder | What it does |
|---|---|---|
| App | `lib/`, `android/`, `ios/` | Flutter app: tasks and discipline coins, focus timer, health data (Health Connect / Apple Health), study rooms with chat, friends and social plaza, avatar editor and shop, onboarding, daily records and reports, privacy settings |
| Web | `web_dashboard/` | Web companion: town map and facilities, weekly planner that sends tasks to the App, room and friend pages, group and family pages, operations workbench |
| Backend | `functions/`, `firestore.rules`, `storage.rules` | Cloud Functions (activity ledger, rewards, rooms, social safety, thanks cards, privacy export and account deletion) and the Firestore / Storage security rules |
| Devices | `firmware/` | Focus device and competition demo firmware with host tests; the App talks to the device over BLE |
| Scripts | `scripts/` | Seeding, migration and emulator test helpers |
| Decisions | `docs/adr/`, `CONTRIBUTING.md` | Architecture decisions and contribution rules |

## Development

App:

```sh
flutter pub get
flutter analyze
flutter test
```

Web and shared contracts (`scripts` holds the dependencies some tests import):

```sh
npm ci --prefix scripts
node --test test/*.js
```

Cloud Functions:

```sh
npm ci --prefix functions
npm --prefix functions test
```

Firestore / Storage rules and transaction tests run against the local Firebase
emulators (see `.github/workflows` for the exact list):

```sh
firebase emulators:exec --only auth,firestore,storage --project nudge-discipline-app "<test command>"
```

Firmware host tests need `make` and a C++17 compiler (on Windows, run them in WSL):

```sh
make -C firmware/nudge_competition_demo test
make -C firmware/nudge_focus_device test
```

To point the Web companion at local emulators, copy
`web_dashboard/assets/runtime-config.example.js` to `runtime-config.js` and set
`useLocalEmulators: true`; it only takes effect on `localhost` / `127.0.0.1`.

## Notes

- The automated tests above cover code paths with fakes and local emulators.
  They are not a substitute for checks on real phones, the production Firebase
  project, App Check credentials or the physical device.
- Deployment, production migrations and production data changes are done only
  by the maintainers.
