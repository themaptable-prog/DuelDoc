# Publish DuelDoc Notebook

## Publish v2026.12.27.8 from the existing Windows checkout

1. Extract the release ZIP into `C:\Layaider\Repositories\DuelDoc` and merge the folders. Keep the private `cloud/wrangler.jsonc` already on this machine. The script uses the existing Worker, D1 database and Gmail grant. The domain `themaptable.com` must be active in that Worker’s Cloudflare account.
2. Open PowerShell 7 with Node 24 and run the following commands. The script checks the release, applies any pending D1 migrations, attaches the branded hostname and waits for the release to respond there.

```powershell
Set-Location C:\Layaider\Repositories\DuelDoc
.\Publish-Notebook.ps1
```

3. Open [the branded notebook](https://notebook.themaptable.com/) and sign in. Test opening an existing note from a second device using the instructions below. The old Worker address also serves the same notebook during the transition.
4. Once that test passes, sync all release files, including cloud/test/connection.test.mjs, to GitHub using your usual workflow. From [the Pages editor](https://themaptable-prog.github.io/DuelDoc/), open Notebook and confirm the branded address. In an installed copy, choose **App → Check for updates**, then apply the update.

The public repository uses `cloud/wrangler.example.jsonc` as its deployment template. The publishing script removes the private configuration from Git’s index if an older release tracked it. The local file stays on disk. For a new workstation, copy the example to `cloud/wrangler.jsonc`, fill in the existing database ID and sign in with Wrangler. Preserve the Worker’s original IDENTITY_SECRET to keep accounts linked to their notes.

## Notebook connection in .8

- Keep using the address where your existing notes are saved. The branded editor loads its account panel inside the app. The GitHub Pages editor opens a separate account window. After connecting, choose **Return to editor** and leave that window open for live sync.
- If the account window closes or fails to load, **Notebook** still opens the device index. The Cloud filter switches back to All. Open a downloaded note and continue editing. Use **Reconnect** to bring cloud access back. Allow pop-ups for the Pages editor if Chrome blocks the account window.
- During a temporary disconnect the editor can display the last cloud titles for up to five minutes in the open tab. These titles are marked **Cloud only · last seen**. Reconnect to download the text. Choose **Keep on device** for notes you need offline. Closing a tab or starting a new account session clears the preview. Lock and sign-out clear cloud previews immediately in the connected editor.
- While a notebook is connected, the index hides downloaded notes linked to other accounts. These copies still exist in that browser profile. Sign-out and browser storage behaviour are described below.
- If the connection drops, the branded editor can retry in place. GitHub Pages needs a click on **Reconnect** to reopen a closed account window. Pending device changes sync after reconnection. No DNS settings, keys or local storage need to be reset for this update.

## Chrome installation after the identity fix

On GitHub Pages, older releases declared a shared root app ID. If Chrome offers to update another installed app, cancel that prompt. Deploy the Worker and sync the Pages release. Open your usual editor address in a regular Chrome tab, use **App → Check for updates** and **Restart to update** if offered, then install **Dual Doc**. A Pages installation made under the old shared ID may need this one-time separate install. Existing notes remain in the browser profile for that address. Keep site data and the other installed apps in place.

The dedicated notebook hostname retains its existing Chrome app ID. Chrome treats the branded and GitHub Pages addresses as separate installations; use the address where your local drafts are stored.

## Using the note index

The original two-pane editor runs on both hosts. Each address has its own device library. Start on the address where you already keep your drafts. Updating from .7 uses the same local records, app IDs, database and encryption keys.

1. Open **Notebook** or **Open**. Choose **New note** to create a named device note, **Keep active document** to add the current document, or **Open a file** to use the original file picker. The editor still supports ordinary files and drafts. A device note saves while you type.
2. **Connect notebook** opens the account panel on the branded host. On GitHub Pages, approve the connection in the separate account window and keep that window open for sync. Reconnect if you close it.
3. Choose **Sync this note** beside a device note to share it across your devices. Choose **Keep & open** to download a cloud note and open it in the current pane. Choose **••• → Keep on device** to download without replacing your active document. A linked pair occupies one row.
4. Click a title to open. Use **••• → Open beside** to keep the active pane in view. The editor asks before replacing an unsaved draft in the other pane. **Pin** keeps the note at the top on this device. You can sort by recent changes or title. Older device notes may have no date until you edit them.
5. Search checks titles and the text of downloaded notes on your device. It only checks titles for cloud-only notes. **Device** shows offline copies, **Cloud** shows the connected account’s notes, and **Review** lists waiting edits and conflicts.
6. While connected, selected notes sync after edits, on Save, on return to the editor and periodically. **Sync now** requests a check. If another device changed the same note, use **••• → Keep edits as new cloud note** to preserve both versions. The other version becomes available to download separately.

## Copies and privacy

- **Stop syncing** separates the copies. **Remove from device** removes the device copy, including any changes that have not been uploaded. **Delete from cloud** removes the online copy and retains downloaded copies.
- The device library is available to anyone using this browser profile, including offline. **Lock** forgets the cloud key but leaves those copies. Ordinary file drafts also stay in browser storage.
- **Account & devices → Sign out** keeps downloaded copies by default. To remove fully synced copies, select **Remove fully synced copies from this editor** in the sign-out dialog while connected. Keep the editor open until it displays the result. Cleanup uses a fresh cloud revision list and only affects the connected editor address in this browser profile.
- Unsent edits, conflicts, missing or changed cloud revisions, device-only notes, other accounts, exported files and copies at other addresses stay in place. Check the **Device** list after sign-out, especially on a shared computer. Close any other tabs that still display private notes.
- The ordinary sign-out option remains available without removal if the revision check fails. Keep your recovery key or a trusted device available.

## Open an existing notebook on another device

1. Open Notebook in the editor and start sign-in on the new device. Leave the requesting tab open. Select **Remember the notebook key on this device** if this is a personal browser you want to use for future approvals.
2. Open the email anywhere. If the approving browser already remembers this notebook on the same hostname, compare both codes and choose **Sign in and unlock**. The requesting device opens the notebook automatically.
3. If the email offers **Approve sign-in**, compare the sign-in code and approve. Then open your notebook in an already unlocked browser, choose **Notebook → Account & devices → Approve device**, and select and confirm the code displayed on the new device. This also works from the old Worker address when moving to the branded one. If the requesting tab was reloaded, choose **Request device approval** to get a fresh code.

A development build may have remembered a key that its browser cannot export. To enable sharing from that browser, enter the saved recovery key there once. The new device receives the key through the encrypted transfer. If all trusted devices are unavailable, use the saved recovery key to unlock a new one. First-time notebook owners should keep that recovery key in their password manager.

## Set up the Gmail sender on a fresh installation

The release uses **themaptable@gmail.com** as its public sender. An existing working sender can skip this section.

### Prepare a Google Desktop client

1. Open [Google Cloud Console](https://console.cloud.google.com/) in a browser. Select a project dedicated to DuelDoc mail, or create one.
2. Enable the [Gmail API](https://console.cloud.google.com/apis/library/gmail.googleapis.com) in that project.
3. In [Google Auth Platform](https://console.cloud.google.com/auth/overview), configure **Branding** with the application name “DuelDoc Mail” and your support/contact email. Under **Audience**, choose **External** for a personal Gmail account. If using Testing, add `themaptable@gmail.com` under Test users. Under **Data Access**, add `openid`, the user email scope and `https://www.googleapis.com/auth/gmail.send`.
4. Under [Clients](https://console.cloud.google.com/auth/clients), create a client with application type **Desktop app**. Download its JSON to your Windows Downloads folder and rename it `DuelDoc-Gmail-Desktop.json`. Keep credentials outside the Git repository.

Google issues seven-day refresh tokens to External apps in Testing when Gmail sending access is requested. For ongoing use, move the dedicated OAuth app to **In production**, complete any verification Google requires, then authorize again. Verification email sent through Gmail appears in the sending account’s Sent folder, including the recipient and approval link. The notebook retains its ten-minute link expiry.

### Grant Gmail access and deploy the updated Worker

Use your existing Wrangler login for the account hosting the notebook. From PowerShell:

```powershell
Set-Location C:\Layaider\Repositories\DuelDoc\cloud
node .\authorize-gmail.mjs "$HOME\Downloads\DuelDoc-Gmail-Desktop.json"
```

Choose **themaptable@gmail.com** in the Google consent screen and allow email identification and sending. The helper checks Google’s verified mailbox identity and send permission before installing the grant as **GMAIL_SENDER_OAUTH** on **dueldoc-notebook**. It opens a temporary callback on this computer. If the browser does not open, copy the printed link into a browser on the same computer. Success prints “Gmail sender verified and stored for dueldoc-notebook.”

Check the names of this Worker’s secrets:

```powershell
npx --yes wrangler@4 secret list --name dueldoc-notebook
```

Keep the existing **IDENTITY_SECRET**. If you have never configured one and the notebook has never registered users, generate a random 64-character value in your password manager, save it, then enter it at the prompt from `npx --yes wrangler@4 secret put IDENTITY_SECRET`. If an established notebook is missing this secret, restore its original value.

Once **GMAIL_SENDER_OAUTH** and **IDENTITY_SECRET** are listed, deploy:

```powershell
npx --yes wrangler@4 deploy
```

## What is stored

The notebook uses browser Web Crypto AES-256-GCM. Each title and body has a fresh random IV per encryption. Authenticated context binds it to the account, note ID, revision and field. Browsers encrypt the notebook key for each requesting device using its temporary RSA-OAEP public key. The Worker relays the encrypted key. The receiving browser holds the private key in tab memory. When you choose to remember a notebook, IndexedDB stores the recovery key encrypted with a browser-local, non-exportable AES key. Explicit Lock and Sign out remove it for that account in the current browser. Other already-unlocked tabs or devices should also be locked individually.

The Worker sees the email address when sending a link. D1 retains a keyed account identifier, hashed device and approval tokens, encrypted note fields, note IDs, revision numbers, times and rate counters. Each device transfer stores a temporary public key and, after approval, an encrypted envelope. Requests expire after ten minutes. Email ownership grants a session. Reading the notes also requires the notebook key. Losing all copies of the key loses access to the saved content. No password-reset email can recover that key.

Unlinked editor drafts use the original local storage. Device library notes use IndexedDB with a browser-local non-exportable AES-GCM key. A pane restored with a library note stores its reference in the old draft slot. The title and text of the linked note are saved in the encrypted device library. Local libraries are specific to each browser profile and site address. The cloud account and encrypted notes are shared across both addresses.

Approval links expire after 10 minutes. Sessions last 30 days. Link previews can display the approval page without authorizing a device. Saving uses a revision check. If two devices edit the same note, the second can save its edits as a copy or reopen the newer note. A notebook supports up to 256 notes, each with up to 256 KiB of UTF-8 body text.

## Release checks

Use Node 24 and run `node --test cloud/test/gmail.test.mjs cloud/test/notebook.test.mjs cloud/test/pwa.test.mjs` from the repository root. The tests use simulated Google responses and a local SQLite database. Complete the two-device sign-in check above after deployment.

[Google Desktop OAuth](https://developers.google.com/identity/protocols/oauth2/native-app) · [Google refresh-token lifetime](https://developers.google.com/identity/protocols/oauth2#expiration) · [Gmail send permission](https://developers.google.com/workspace/gmail/api/auth/scopes) · [Gmail Sent label](https://developers.google.com/workspace/gmail/api/guides/labels)
