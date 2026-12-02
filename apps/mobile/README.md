# SmartSafe Mobile

Expo (React Native) app for SmartSafe, using Expo Router. Sign-in, first-login temporary-password change, password recovery, sign-out, Settings, account management, an optional biometric lock, Telegram setup, routing, and delivery history (Settings > Notifications), and device registration, Device Keys, and the safe PIN (Settings > Device connection) use the real API. Setup is for the Master only. Dashboard, Monitoring, Alerts & Events, and Camera & Evidence show real data from the dashboard read API (JB-022): readings with Stale and Offline states, the 24-hour trend, events with server filters and reference search, and alarm photos loaded with the session token; only the Master can delete a photo. The app does not open the safe.

This folder is a Bun workspace. Run `bun install --frozen-lockfile` from the repository root, not here, because the whole repository shares the root `bun.lock`.

## Commands

Run from this folder, or use `bun run dev:mobile` from the root to start the dev server:

```sh
bun run start              # start the Expo dev server
bunx expo install <pkg>    # add a package at a version that matches the Expo SDK
bunx expo install --check  # check package versions against the SDK
bunx tsc --noEmit          # type-check the app
bun run lint               # ESLint with eslint-config-expo (bun run lint:mobile from the root)
```

Routes live in `src/app/`. Expo-specific rules for coding agents are in [`AGENTS.md`](./AGENTS.md).

## API

Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL` to the API origin. A phone cannot reach `localhost` on your laptop, so use the laptop's LAN address and start the API with `HOST=0.0.0.0`.

The app uses the same API as the web. Login sends `client_type` as `android` or `ios`, and the response returns a token for `Authorization: Bearer`. Store that token with secure storage backed by Android Keystore / iOS Keychain, such as `expo-secure-store`, never in AsyncStorage. See [`docs/system-design/authentication.md`](../../docs/system-design/authentication.md).
