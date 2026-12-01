# Kilo Pay POS: Mobile app (step 2 of 3)

React Native (Expo) cashier app. Tailwind styling through NativeWind, Poppins font.
Works offline: every sale is saved on the phone first and uploaded when the server is reachable.

## What it does

- **Sell:** pick an item, weigh (simulated scale for now), add to cart, pay cash or M-Pesa, print.
- **Receipt:** shown exactly as a 58mm thermal printer would print it (32 characters wide). Print again, or share to WhatsApp as text.
- **History:** every sale on this phone with a status: *Waiting* (not uploaded yet), *Uploaded*, *Needs attention*.
- **Stock:** remaining kg per product (server figure minus sales not yet uploaded).
- **Settings:** account, sync status, sign out.

The scale and printer are simulated, behind two small interfaces (`src/lib/scale.ts`, `src/lib/printer.ts`). When the real hardware arrives, you write a Bluetooth driver that implements the same interface and nothing else changes.

## Run it

Needs the API running (see the main README) and the seeded demo logins.

```bash
cd apps/mobile
npm install           # .npmrc relaxes one harmless React peer-dependency warning
npx expo start
```

Scan the QR code with the **Expo Go** app on your phone. This project uses Expo SDK 58, so Expo Go must be up to date (update it from the Play Store if it says the SDK is unsupported).

On the login screen open **Server settings** and enter your API address (see the next section), then sign in with:

| Who | Phone | Password |
|---|---|---|
| Owner | 0711111111 | owner1234 |
| Cashier | 0722222222 | cashier1234 |

## Connecting your phone when the code runs in WSL

WSL2 sits behind its own private network, so by default your phone cannot reach it. Two ways to fix that:

**Option A (simplest): mirrored networking.** In Windows, create or edit `C:\Users\<you>\.wslconfig`:

```ini
[wsl2]
networkingMode=mirrored
```

Then in PowerShell (as Administrator):

```powershell
wsl --shutdown
Set-NetFirewallHyperVVendorSetting -Name '{40E0AC32-46A5-438A-A0B2-2B479E8F2E90}' -DefaultInboundAction Allow
New-NetFirewallRule -DisplayName "Butchery dev" -Direction Inbound -Protocol TCP -LocalPort 3000,8081 -Action Allow
```

Restart the API and Expo. Find your Windows Wi-Fi address with `ipconfig` (the "IPv4 Address" of your Wi-Fi adapter, like `192.168.1.20`) and use `http://192.168.1.20:3000` as the server address in the app. Phone and computer must be on the same Wi-Fi.

**Option B: no network changes.** Run Expo with `npx expo start --tunnel` (it will offer to install a small helper), and deploy the API to a free host such as Render, pointing it at the same Neon database. Then use the host's `https://...` address as the server address.

Testing offline: switch the phone to airplane mode, sell a few items (the History tab shows them as *Waiting*), switch back on, and watch them flip to *Uploaded*. The owner's dashboard shows them once uploaded.

## Checks

```bash
npm test             # money, receipt and scale logic (no phone needed)
npm run typecheck    # TypeScript
npm run bundle       # builds the full Android bundle (catches missing imports and styling errors)
```

## How the offline part works

- A sale gets its UUID and receipt number (`D1-000123`) on the phone, in one database transaction, so numbers never repeat and nothing needs the internet.
- Uploads are idempotent: the server ignores a sale it already has, so a dropped connection mid-upload can never double count.
- The phone syncs on login, every minute, when the app returns to the foreground, and when the network comes back. Upload comes first, then products, prices and stock are downloaded.
- If the server rejects a sale (for example a receipt number clash) it is kept and marked *Needs attention* instead of being thrown away.
- Signing out never deletes unsent sales. A different business cannot sign in on a phone that still holds unsent sales from another one.
- Money and weight are whole numbers (cents, grams) and rounded exactly like the server, so the printed receipt always matches what is stored.

## Not built yet

Real Bluetooth scale and ESC/POS printer drivers, M-Pesa STK push (the M-Pesa option is a manual "customer paid, enter the code" for now), restocking from the phone (owners do it on the web dashboard), and an `https` setup for a production build (Android blocks plain `http` in release builds, fine for testing in Expo Go).
