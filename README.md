# Gold Jewelry Calculator

A mobile-first, 100% offline Android app built with plain HTML, CSS, and vanilla JavaScript wrapped in Capacitor (`com.goldcalc.app`).

## Features

- **4 Modes in a 2x2 Segmented Grid**:
  1. **Rate → Price**: Calculates gold value, wastage, subtotal, GST (default 3%, editable), and final jewelry rate.
  2. **Price → Wastage**: Reverse-calculates hidden wastage amount and wastage % from the final price paid. Treats rounded differences within ±₹ 1 as `0 %` (`₹ 0.00`), and warns when the final price is lower than gold value + GST.
  3. **Profit / Loss**: Compares today's gold value against the last purchased total value with green profit / red loss / break-even cards and break-even rate per gram.
  4. **Gold Rate / g**: Computes the effective gold rate per gram at purchase after removing GST and wastage.
- **Live Calculations**: Results update automatically as you type, with a **Reset** button per tab.
- **Indian Currency Formatting**: Uses `toLocaleString('en-IN')` with 2 decimals (e.g., `₹ 1,29,986.00`).
- **Offline History**: Saves the last 8 calculations in `localStorage` with tap-to-restore and a **Clear** button.
- **Native Share Sheet**: Uses `@capacitor/share` (`Copy / Share Result`) with browser clipboard fallback.
- **Gold & Cream Theme**: Supports automatic light/dark mode (`prefers-color-scheme`), notch safe areas, `44px+` touch targets, `17px` decimal numeric inputs, portrait lock, and a gold adaptive icon + splash screen (Android 8 / API 26+).

## Project Structure

```text
.
├── .github/workflows/build-apk.yml   # Automated GitHub Actions APK build
├── android/                          # Capacitor Android project (minSdk 26)
├── tests/calculator.test.js          # Zero-dependency unit tests
├── www/                              # Offline HTML/CSS/JS web app
│   ├── index.html
│   ├── css/styles.css
│   └── js/
│       ├── calculator.js             # Pure calculation formulas & formatting
│       └── app.js                    # UI state, live rendering, history & Share
├── capacitor.config.json
└── package.json
```

---

## 1. Build Automatically with GitHub Actions (No Local Setup Required)

1. Create a new GitHub repository and upload (push) all files in this folder to the `main` branch.
2. Open the **Actions** tab in your GitHub repository.
3. Wait for the **Build Android Debug APK** workflow to finish (or click **Run workflow** if triggered manually).
4. Click the completed workflow run, scroll down to **Artifacts**, and download **app-debug** (extract the ZIP to get `app-debug.apk`).

---

## 2. Build Locally with Android Studio

### Prerequisites
- **Node.js** (v18 or v20+)
- **Java JDK 17**
- **Android Studio** (with Android SDK API 34 and Build-Tools installed)

### Steps
1. Open a terminal in the project root and install dependencies:
   ```bash
   npm install
   ```
2. Run the unit tests:
   ```bash
   npm test
   ```
3. Sync web assets and Capacitor plugins into the Android project:
   ```bash
   npx cap sync android
   ```
4. Open the `android/` folder in **Android Studio** (or run `npx cap open android`).
   - Android Studio will automatically initialize the Gradle wrapper and sync Gradle dependencies.
5. Build the debug APK:
   - From Android Studio menu: **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
   - Or from the `android/` directory in a terminal:
     ```bash
     ./gradlew assembleDebug
     ```
     *(On Windows PowerShell/CMD: `.\gradlew.bat assembleDebug`)*
6. Find the generated APK at:
   ```text
   android/app/build/outputs/apk/debug/app-debug.apk
   ```

---

## 3. Install `app-debug.apk` on Your Android Phone

1. Transfer `app-debug.apk` to your Android phone (via USB, Google Drive, or downloading the GitHub Actions artifact directly on the phone).
2. Tap `app-debug.apk` in your phone's **Files** / **Downloads** app.
3. When Android prompts that your browser or file manager isn't allowed to install unknown apps:
   - Tap **Settings** in the prompt.
   - Enable **Allow from this source** (under **Install unknown apps**).
4. Go back and tap **Install**, then open **Gold Jewelry Calculator**.
