# FinTrack Mobile

Expo (React Native + TypeScript) app for FinTrack. It uses the same backend API as the web app, so your data is the same on both.

## Features

- Register, log in, reset password request, log out (tokens kept in the device's secure storage)
- Overview: balance, income, expenses, savings, cash flow chart, spending by category, recent transactions, budget summary
- Transactions: list with filters and search, add, edit, delete
- Quick Add Expense: amount, category, description; date and time are set automatically
- Budgets: monthly budgets with progress and warnings
- Savings goals: progress, add money, history
- AI assistant: "My finances" (answers from your own data) and "Learn" (answers from the approved financial education documents)
- Profile: name, currency, change password

## Tech stack

Expo SDK, Expo Router, TypeScript, TanStack Query, Axios, expo-secure-store, react-native-gifted-charts.

## Requirements

| Tool | Version / note |
|---|---|
| Node.js | 20 or newer (`node -v`) |
| npm | comes with Node |
| Expo Go app | install from Play Store / App Store on your phone |
| Backend | the FinTrack backend must be running (`backend/`) |
| Network | phone and computer on the **same Wi-Fi** (or see "Network problems") |

## Quick start

### 1. Start the backend

```bash
cd backend
npm run dev
```

It must print `FinTrack backend listening on port 4000`. For the AI tab also start the AI service (`cd ai-service && npm run dev`).

### 2. Set the API address

The phone cannot use `localhost` (that would be the phone itself). Use your computer's local IP address.

```bash
hostname -I | awk '{print $1}'      # Linux: prints something like 192.168.1.10
```

Copy `.env.example` to `.env` and set:
```env
EXPO_PUBLIC_API_URL=http://192.168.1.10:4000/api
```

| Where the app runs | `EXPO_PUBLIC_API_URL` |
|---|---|
| Real phone (Expo Go) | `http://<computer-ip>:4000/api` |
| Android emulator | `http://10.0.2.2:4000/api` |
| Phone over USB (`adb reverse`, see below) | `http://localhost:4000/api` |
| Deployed backend | `https://your-domain/api` |

**Check it first:** open `http://<computer-ip>:4000/api/health` in the **phone's browser**. You should see JSON with `"status":"ok"`. If you do not, fix the network before starting the app.

> `EXPO_PUBLIC_` variables are bundled into the app. Never put secrets in them.

### 3. Install and run

```bash
cd mobile
npm install
npx expo start
```

### 4. Open the app

- **Android phone:** open Expo Go and scan the QR code.
- **iPhone:** scan the QR code with the Camera app, then open it in Expo Go.
- **Android emulator:** start the emulator, then press `a` in the terminal.

After you change `.env`, restart with a clean cache:

```bash
npx expo start -c
```

## Environment variables

| Name | Required | Description |
|---|---|---|
| `EXPO_PUBLIC_API_URL` | yes | Base URL of the backend API, including `/api`, no trailing slash |

## Scripts

| Command | What it does |
|---|---|
| `npm start` | start the Expo dev server |
| `npm run android` | start and open on an Android emulator or device |
| `npm run ios` | start and open on the iOS simulator (macOS only) |
| `npm run typecheck` | TypeScript check |
| `npx expo-doctor` | check the project for common problems |
| `npx expo install --fix` | fix package versions that do not match the Expo SDK |

## Network problems

Many campus and public Wi-Fi networks block device-to-device traffic. Use one of these:

1. **Phone hotspot:** turn on your phone's hotspot, connect the computer to it, run `hostname -I` again and update `.env`.
2. **USB (Android):**
   ```bash
   sudo apt install adb
   adb devices                      # your phone must appear (USB debugging on)
   adb reverse tcp:8081 tcp:8081    # Expo dev server
   adb reverse tcp:4000 tcp:4000    # backend
   ```
   Set `EXPO_PUBLIC_API_URL=http://localhost:4000/api`, restart with `npx expo start -c`, and in Expo Go enter `exp://localhost:8081`.
3. **Linux firewall:** if `sudo ufw status` says active, run `sudo ufw allow 4000/tcp` and `sudo ufw allow 8081/tcp`.

## Troubleshooting

| Problem | Fix |
|---|---|
| `Network request failed` or timeout | Wrong IP or still `localhost`, backend not running, different Wi-Fi, or firewall. Run the `/api/health` check from the phone's browser. |
| Works in the PC browser but not on the phone | The backend must listen on all interfaces (not only 127.0.0.1) and the firewall must allow port 4000. |
| Changed `.env` but nothing changed | `npx expo start -c` |
| `ENOSPC: System limit for number of file watchers reached` | `echo fs.inotify.max_user_watches=524288 | sudo tee -a /etc/sysctl.conf && sudo sysctl -p` |
| Expo Go says the project is incompatible | Update Expo Go from the store, or run `npx expo install --fix` |
| `Unable to resolve module ...` | `rm -rf node_modules && npm install && npx expo start -c` |
| 401 on every request after login | Check that the URL ends with `/api` and the backend JWT secrets are set |
| AI tab shows "busy" or "unavailable" | Start the AI service and check `GET /api/ai/health` |
| QR code does not connect | Same Wi-Fi? Otherwise use the hotspot or USB option above |

## Project structure

```
mobile/
├── app/            screens and navigation (Expo Router)
│   ├── (auth)/     login, register, forgot password
│   ├── (tabs)/     overview, transactions, budgets, savings, assistant
│   ├── quick-add.tsx
│   ├── transaction-form.tsx
│   └── profile.tsx
├── api/            Axios client, auth, resources, savings and AI calls
├── context/        auth state
├── components/     shared UI and category icons
├── constants/      theme (colors, spacing)
├── utils/          formatting and date helpers
└── types/          TypeScript types
```

## Build an Android APK (demo / submission)

```bash
npx eas-cli login
npx eas-cli build:configure
npx eas-cli build -p android --profile preview
```

EAS gives you a download link for the installable `.apk`. Notes:

- The APK needs an API address it can reach. A LAN IP only works on the same network, so deploy the backend and use an `https://` URL.
- Android blocks plain `http://` in release builds. Use HTTPS, or for a local demo add the `expo-build-properties` plugin with `android.usesCleartextTraffic: true`.

## Security notes

- Access and refresh tokens are stored with `expo-secure-store`, never in plain storage.
- The app never stores your password.
- Do not commit `.env`; commit only `.env.example`.
