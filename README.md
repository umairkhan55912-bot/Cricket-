# Cricket Live Pro (version 2.1)  ·  Developed by Umair Khan

Cricket Live Pro is the new name of Umair Khan Cricket. It installs **as an update over the old app** (same package
`com.umairkhan.cricket`, same signing key, version code 7), so no second app appears.

## Version 2.1 and the premium match screens (website only, no new APK)
* APK 2.1 opens the live website, so match-screen changes reach installed 2.1 apps automatically.
* Publishing: ask for a change; it is pushed to the `main` branch, GitHub Actions tests, builds and publishes it
  (about 2-10 minutes; a phone may need one more opening to show it).
* Match page tabs: **Live**, **Scorecard**, **Commentary**, **Summary**. Everyone, including guests, can see all four.
* Live tab: team header with logos, big score, run rate, and during a chase the target, runs needed, balls left and
  required run rate. Striker, non-striker and current bowler each show their photo directly beside the name and figures
  (batters: runs, balls, 4s, 6s, strike rate; bowler: overs, maidens, runs, wickets, economy). Players without a photo
  show an original default cricket avatar. Last two overs are shown as ball chips.
* Commentary is written only from recorded data (bowler, batter, runs, extras, wickets). Photos can only be uploaded
  from the website in a browser. Only the tournament admin can score; separate scorer accounts are not built yet.
* New test: `python3 test/match.py SHOTS`.
* **Broadcast v3 (compact):** one header strip (both teams, logos, scores, batting side highlighted), 5-chip chase row (target, need, balls left, run rate, required rate), slimmer photo cards (batters left, bowler mirrored right), segmented tabs, styled scorecard, commentary and result banner, tablet layout from 720 px, subtle animations (switched off for reduced-motion).
* **Live sync fix:** the scorer's match screen now always says whether other people can see the match (LIVE ONLINE / UPLOADING / NOT ONLINE / NOT UPLOADED).
  Starting a match while signed in puts the tournament online automatically (no manual Share). "Test" reads the database the way a guest does and lists what is wrong.
  A signed-out scorer is told scores are not uploaded. Test: `python3 test/sync.py SHOTS` (scorer + guest, every scoring action).
* **Scoreboard v2:** big score, batters on the left, the bowler mirrored on the right, large photos with rings.
* **Photos:** Teams > **Add player photos** is one page with an Add photo button per player and logo. The installed app
  cannot open the phone gallery (its built-in browser has no file picker; fixing that needs a new APK), so there that page
  shows **Open photo page in browser**: sign in once in your phone's browser, add the photos, and they appear everywhere.
  Test: `python3 test/photos.py SHOTS`.

## Version 2.1: start-up fix
2.0 could stay on "Opening..." because the app's WebView has no navigation handler (a redirect to another address is
not followed). The start page (`tools/loader.html`) now never changes address. It downloads the latest page from the
website and writes it into itself, so browser storage stays the same as in 1.x and saved tournaments remain visible.
With no internet it uses the page it saved last time, and if it has never been online it shows the copy stored inside
the APK in a frame. Install `CricketLivePro-2.1.apk` over 2.0 or 1.5 (same key, version code 8).

## How updates now work
* The installed app opens a small start page. It checks your website
  (`https://umairkhan55912-bot.github.io/Cricket-/`). If the website has version 2 or newer, the app opens it
  (with `?apk=2.0`). **Routine changes (design, screens, translations, features) now only need you to upload
  `index.html` and `sw.js` to GitHub.** Users get them next time they open the app (the page is always fetched fresh).
* If the website cannot be reached (no internet) or still has the old version, the app opens a saved copy of the
  pages that is inside the APK. That copy still sees the data stored by the earlier app.
* **A new APK is still needed for:** the app name or icon, permissions, a native photo/camera picker (photos cannot be
  added from inside the installed app, use the website in your browser), fullscreen video, push notifications,
  WebView settings. Push notifications are not included.
* Change the number in `www/version.js` (`WEB_VERSION`) each time you publish, then build the website (below).

## Build and publish the website
`python3 tools/build_web.py OUTPUT/index.html` writes `index.html` and `sw.js` next to each other.
Upload **both** to the root of the GitHub repository (Add file > Upload files) and commit.

## Build the APK (no Android SDK needed)
`python3 tools/build_apk.py CricketLivePro-2.0.apk private/signing-key.pem`
Keep `signing-key.pem` private and safe. Updates only install over the old app when signed with this same key.

## Your data
Tournaments shared online live in Firebase. The website (and the installed app after the update) shows them after
**Settings > Account > Sign in > Load my online tournaments**. Settings > **Copy backup** copies everything stored
on the phone as text. The earlier app's stored data is never deleted.

## What is new in 2.0
English/Urdu (right to left, remembered), stadium opening screen, bottom navigation, Settings (language, update
check, auto-check), Players with search and team/role filters, team pages, in-app notifications, editable tournament
location, Facebook Live beside YouTube (with an "Open in Facebook" fallback), backup button.

## Tests (desktop Chromium, stand-in database)
`node --test test/*.test.js`, `python3 test/e2e.py`, `guest.py SHOTS`, `video.py SHOTS`, `web.py www/index.html SHOTS`,
`features.py OLD_WWW SHOTS`, `pro.py`. Not tested: a real phone, Safari, real Firebase, real YouTube/Facebook streams.

---
# Earlier versions (1.x)

## New in 1.5: video inside the Android app
1. Upload the new `index.html` to GitHub first, then update the APK.
2. Publish the 1.4 rules if you have not (below).
3. Open the **website**, sign in under **Account** once. This records the website address for the app.
The app plays YouTube through a player page on your website. Fullscreen may not work in the app; turn the phone
sideways for video beside the score. Streaming setup (YouTube and Larix) is unchanged; allow embedding.

## New in 1.4: Guest button and player match figures
1. Update the website (upload the new `index.html`) and the APK.
2. In the app: **Account** > sign in > **Copy rules**.
3. Firebase: **Databases & Storage > Realtime Database > Rules**, replace everything, paste, **Publish**.
   (The copy in `database.rules.json` has a placeholder; use the one the app gives you.)
4. In the app: **Account > Test connection**. Wait for "The Guest button is switched on".

Anyone who opens the website can then see every shared tournament, including names and photos.
Use **Teams > Hide from guests** for private or test tournaments. If a match is left unfinished it stays live:
finish it or use **Abandon**.

## Features from 1.3
**Update the website:** open your `cricket` repository on GitHub, **Add file > Upload files**, choose the new
`index.html` (same name), **Commit changes**. Wait up to 10 minutes, then reload. First-time publishing is below.

**Update the APK:** open `UmairKhanCricket-1.5.apk` and press **Update**. Do not uninstall first.

- **Photos and logos:** on the website, sign in, open a tournament > **Teams**. Tap a player > **Upload photo**.
  Pictures are shrunk and stored in the Realtime Database. Anyone with the share link can see them, so ask players first.
- **Date, Player of the Match, video:** open a match; the controls are under **Match details and video**.
- **Devices:** score each match from one phone only. Another device reloads online tournaments when the app is opened.

### Live video with YouTube (free)
1. Verify your YouTube channel and turn on live streaming (first activation can take up to 24 hours).
2. In YouTube Studio (use a computer, or Desktop site) create a stream and copy its link and stream key.
3. Install **Larix Broadcaster**, add an RTMP connection with YouTube's stream URL and key, and start filming.
   Never paste the stream key into this cricket app or share it.
4. In the match, **Add YouTube video link**, then **Show as LIVE to viewers**. Press **Stop LIVE** when finished,
   and stop the stream in Larix. Choose **Public** or **Unlisted**, and allow embedding.
- Going live inside the YouTube app itself needs at least 50 subscribers.
- External cameras: OBS on a computer, or a USB (UVC) camera with Larix on Android, if your phone supports it.
- Recording: YouTube archives streams under 12 hours. Highlights: upload or clip on YouTube and add the link.
- Internet: for 720p30, YouTube lists at least 3 Mbps upload (8 recommended). Test your upload speed first.
  3 Mbps is about 1.35 GB of mobile data per hour. Viewers use their own data.
- Both the APK and the website play video with the scorecard. Video runs some seconds behind the score.

### Paid alternative (not built)
Cloudflare Stream accepts RTMP and plays HLS: $5 per month per 1,000 stored minutes, $1 per 1,000 minutes watched.
For example, 50 viewers for 3 hours is 9,000 minutes, about $9. It needs extra development.

## Website version (Android and iPhone, nothing to install)
`web/index.html` is the whole app in one file (rebuild: `python3 tools/build_web.py web/index.html`).
1. Create a free account at https://github.com.
2. New repository, name `cricket`, **Public**, create it.
3. Upload `index.html` (keep that exact name) and **Commit changes**.
4. **Settings > Pages**: **Deploy from a branch**, branch **main**, folder **/ (root)**, **Save**.
5. After up to 10 minutes the site is at `https://YOUR-USERNAME.github.io/cricket/`.

Score each match from one place only (website or APK). Tournaments that were never shared stay in the
old APK. Browsers can clear saved data, so sign in and press Share early to keep an online copy.

## 1. Install
Copy `UmairKhanCricket-1.5.apk` to your Android phone (Android 7 or newer), tap it, and allow
"Install unknown apps" for the app you opened it from. Play Protect may warn about an unknown developer.

You can create tournaments and score matches straight away. Sharing needs step 2.

## 2. Firebase (project `umair-khan-cricket`, already built into the app)
Database created in Singapore. Two console steps are needed:
1. Open **Databases & Storage > Realtime Database > Rules**. Delete everything, paste the text below, press **Publish**.

```json
{
  "rules": {
    "tournaments": {
      "$tid": {
        ".read": true,
        ".write": "auth != null && ((!data.exists() && newData.child('owner').val() === auth.uid) || (data.child('owner').val() === auth.uid && (!newData.exists() || newData.child('owner').val() === auth.uid)))"
      }
    },
    "users": {
      "$uid": {
        ".read": "auth != null && auth.uid === $uid",
        ".write": "auth != null && auth.uid === $uid"
      }
    }
  }
}
```

2. Open **Security > Authentication**, press **Get started**, open **Sign-in method**, turn on
   **Email/Password** (first switch only) and **Save**.

## 3. In the app
1. Tap **Account**, enter your email and a new password, press **Create account**.
2. Press **Test connection**. Wait for "Sharing is ready".
3. Open your tournament, press **Share**, then **Send on WhatsApp**.

## 4. How viewers watch
They install the same APK, open it, paste the message under **Watch a live score** and press
**Watch as guest**. They need internet but no account. The free Firebase plan allows 100 live
connections at the same time.

## 5. Optional: a link that opens in the browser (no install)
1. Create a free account at https://github.com and create a **public** repository, for example `live`.
2. Unzip `UmairKhanCricket-viewer-website.zip`. Use **Add file > Upload files** to upload all the files
   inside it (not the zip), then **Commit changes**.
3. **Settings > Pages**: source **Deploy from a branch**, branch **main**, folder **/ (root)**, **Save**.
4. After up to 10 minutes the address appears on that page. Enter it in the app under
   **Account > Viewer website**, press **Save website**. Share again to get a clickable link.

## If something fails
| Message | What to do |
|---|---|
| That is not a share code | Use the code from the Share button. It starts with `UKC1.` |
| The code is incomplete | Copy the whole message again |
| Permission denied | Redo the Rules step and press Publish |
| Turn on Email/Password | Redo the Authentication step |
| Cannot connect / Database not found | Check your internet connection |
| This tournament is no longer available | Organiser: open Share again while online |

## Who can change scores
The database rules allow changes to a tournament only by the account that created it. Anyone who has the
link can view it, including team and player names. Other people could create their own accounts and
tournaments in your database, but cannot change yours.

## Scoring notes
- Win 2 points; tie or no result 1. Table order: points, net run rate, wins.
- Wide and no-ball add 1 run and are bowled again. After a no-ball the next ball shows FREE HIT.
- Undo removes one ball at a time. Score each match from one phone only.
- With no internet, scores stay on the phone and upload when the connection returns.

## Not in version 1.0
In-app camera streaming, photo upload inside the APK, knockouts/finals, DLS, super over, penalty runs, retired hurt, per-bowler over limits,
Google sign-in, renaming teams, removing teams or players, voice.

## Build the APK yourself
- **Android Studio:** open the `android` folder, then Build > Build APK(s).
- **Without a computer:** upload this whole folder (including the hidden `.github` folder) to a GitHub
  repository, open **Actions > Build APK**, and download the result.
- **Script:** `python3 tools/build_apk.py app.apk signing-key.pem` (needs `cryptography` and `pillow`).

Android only updates an app signed with the same key. Keep `signing-key.pem` private and safe. An APK
from Android Studio or GitHub uses a different key, so uninstall the old app first (this erases
tournaments that were never shared online).

## Tests
`node --test test/*.test.js`, `python3 test/e2e.py`, `python3 test/guest.py SCREENSHOTS`
