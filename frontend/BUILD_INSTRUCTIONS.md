# Smart Meter Reader - Development Build Instructions

## Prerequisites

1. **Expo Account** - Create one at https://expo.dev
2. **EAS CLI** - Install globally: `npm install -g eas-cli`
3. **Physical Device** - Android phone or iPhone with Bluetooth

---

## Step 1: Download the Project

Download the project from Emergent using the download button, then extract it to your local machine.

```bash
cd /path/to/extracted/frontend
```

---

## Step 2: Install Dependencies

```bash
# Install npm packages
yarn install

# OR using npm
npm install
```

---

## Step 3: Login to Expo

```bash
eas login
```

Enter your Expo account credentials.

---

## Step 4: Configure Project (First Time Only)

```bash
# Initialize EAS project
eas build:configure
```

When prompted:
- Select your Expo account
- Project will be linked to your account

---

## Step 5: Build for Android (APK)

```bash
# Build development APK
eas build --profile development --platform android
```

This will:
1. Upload your code to Expo's build servers
2. Generate an APK with native BLE support
3. Take ~10-15 minutes to complete
4. Provide a download link when done

---

## Step 6: Install on Android Device

1. Download the APK from the link provided by EAS
2. Transfer to your Android device
3. Enable "Install from unknown sources" in Settings
4. Install the APK

---

## Step 7: Build for iOS (Optional)

```bash
# Build for iOS simulator
eas build --profile development --platform ios

# OR build for physical device (requires Apple Developer account)
eas build --profile development --platform ios --device
```

---

## Alternative: Local Build (No Expo Account)

If you prefer to build locally:

```bash
# Generate native folders
npx expo prebuild

# Build Android locally (requires Android Studio)
cd android
./gradlew assembleDebug

# The APK will be at:
# android/app/build/outputs/apk/debug/app-debug.apk
```

---

## Running the App

### After Installing the Development Build:

1. Open the app on your device
2. The app should load with the Smart Meter Reader UI
3. Go to **Settings** → Turn OFF "Mock Mode"
4. Enter your meter address
5. Go to **Debug Console** to test connections

---

## Troubleshooting

### Build Fails
- Ensure you're logged in: `eas whoami`
- Check your app.json is valid JSON
- Try: `eas build --clear-cache`

### BLE Not Working
- Ensure Bluetooth is enabled on device
- Grant all permissions when prompted
- Android 12+: Location must be enabled for BLE scanning

### Connection Issues
- Meter must be powered ON
- Stay within 10 meters of the meter
- Check meter address is correct (6 bytes HEX)

---

## Files Modified for Development Build

| File | Purpose |
|------|---------|
| `app.json` | Added BLE plugin and permissions |
| `eas.json` | EAS build configuration |
| `package.json` | Added react-native-ble-plx, expo-dev-client |

---

## Quick Commands Reference

```bash
# Check Expo login status
eas whoami

# List all builds
eas build:list

# Cancel a build
eas build:cancel

# View build logs
eas build:view

# Update OTA (after first build)
eas update --branch development
```

---

## Need Help?

If you encounter issues:
1. Check Expo documentation: https://docs.expo.dev
2. BLE library docs: https://github.com/dotintent/react-native-ble-plx
3. Share error logs with me for assistance
