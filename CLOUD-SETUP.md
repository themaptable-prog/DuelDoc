# Publish DuelDoc Notebook

## Protect existing notes before updating

If you can still read the notebook anywhere, keep that window open. Before reloading, signing out, locking, uninstalling or clearing browser storage, use that device to approve a second browser. Save any irreplaceable device copies to files. The app can keep a key for a single tab, and restarting that tab ends that access.

1. On the new device, sign in with the same email. Select **Trust this personal device and unlock automatically** only on a personal device. If the unlock screen already displays a device code, keep it open. Otherwise choose **Request device approval**.
2. On the trusted device choose **Notebook → Account & devices → Approve device**. Refresh the list if needed, compare the entire device code and confirm the matching request. Check that the new device can open a cloud note.
3. Choose **Notebook → Account & devices → Show recovery key** in an unlocked notebook and save the key in your password manager. This option appears when the browser has a shareable key. A key from an early build may only let you read the notes locally. Open and save copies while you have access.

Email verifies who can sign in. Only a trusted device with a shareable key or your recovery key can unlock an existing encrypted notebook on a new device. If both are missing, check other Chrome profiles, older notebook addresses, **Open → Device** on the original editor and previously exported files. The Worker cannot reconstruct the key.

## Publish v2026.12.28.2 from the existing Windows checkout

1. Use PowerShell 7.2 or newer, Node.js 24 or newer with npm, and your existing checkout. Keep the original private `cloud/wrangler.jsonc` and Cloudflare secrets. Review the installer in Downloads before unblocking this file.

```powershell
$installer = Join-Path $HOME 'Downloads\Install-DuelDoc-v2026.12.28.2.ps1'
Unblock-File -LiteralPath $installer
& $installer
```

2. Accept the proposed folder if it is your Dual Doc project. The installer tests the release and lists any unexpected differences. Use **REPLACE** only after checking those files. **LOCAL** installs just the source. **CLOUD** installs it and checks the existing Cloudflare service. Source backups are in a dated sibling directory. They do not include browser notes.
3. Use **LOGIN** if Wrangler needs a browser sign-in. Pick the account owning dueldoc-notebook. If the local configuration is missing, **CONFIG** saves a private copy using the verified existing D1 database. A tracked private configuration stops publication. Keep it out of Git. Never replace the identity secret to repair a login.
4. Review the dry run and pending migrations. **DEPLOY** applies pending migrations and publishes the editor and Worker. The deployment uses the release template with the verified database, preserves the workers.dev setting and keeps remote variables. Check [the version endpoint](https://notebook.themaptable.com/api/version) for `2026.12.28.2` and open [the branded notebook](https://notebook.themaptable.com/) in your existing Chrome profile.
5. Check an existing saved note before typing **PUSH** to commit and push the public source on main, or press Enter for LayAider. If the script stops after local installation, resolve the reported issue and rerun it. The installed `Publish-Notebook.ps1` is available for subsequent Worker-only publication.

## Editor shortcuts

Open the movable menu and select **Edge** for one full page, **Split** for two resizable documents, **Thread** for replies under individual paragraphs, or **Workspace** for the file toolbar. Use **Reply to a message** to start a pair of device notes. Use **Compare notes** for existing documents. **Appearance and app settings** contains themes, fonts, offline updates and the movable menu switch. The bottom handle restores hidden controls. Styling inserts plain-text Markdown and offers a preview.

Open **Notebook** to find a device copy, choose what to sync or sign in. Use the branded site for the integrated account panel. Chrome stores the Pages editor and the branded editor separately. Keep a copy of any drafts on the old site.

## Connection and cache recovery

- On the branded site, choose **Appearance and app settings → Refresh app files** or open [the repair page](https://notebook.themaptable.com/repair) in the same Chrome profile after publishing this release. Click **Refresh app files** and wait for the version confirmation. Then reopen the editor. This refreshes Dual Doc’s offline files without removing cookies, device copies or saved keys. It cannot bring back data already erased.
- If the version endpoint also fails with a hostname error, try a different network and retry once the hostname resolves. Repair needs an online connection. Keep the installation and site data in place.
- A pending request lasts ten minutes. The requesting browser can resume after a reload when IndexedDB is available. The matching temporary key stays on that browser. If storage is blocked, keep the tab open. Return to the original requesting browser after approval. The browser that reads the email may be a different device.
- If you lose the connection while opening the email, reconnect and choose **Retry connection** if needed. Approve only after comparing the codes. If you refreshed the email approval page, reopen the original link. It is single-use. If the link was already approved, return to the requesting device before starting another request.
- During an outage, downloaded copies remain available. The app caches only public files. Live sign-in, device approval and downloads still need the notebook service.

## Reopening the notebook

- Update from **Appearance and app settings → Check for updates → Restart to update**. If the restart button is already there, use it directly. Keep your existing installation and browser site data.
- On **notebook.themaptable.com**, the editor checks the current session on launch. With a valid login and a remembered, verified key, it opens the cloud connection directly. Account controls remain under **Account & devices**. If you see **Unlock notebook**, approve from a trusted device or use your recovery key. Choose **Remember the key on this device** only on a personal browser. A signed-out or expired session requires email approval.
- On **GitHub Pages**, connect once after the upgrade. The first **Notebook** click after a subsequent restart will request the separate account window. Choose **Connect this editor**, then **Return to editor** and leave that window open for live sync. If Chrome blocks the window, allow pop-ups for the editor and retry. **Open** always lets you browse device copies without launching that window.
- A title marked **Cloud only · last seen** is a temporary in-memory preview. Selecting it queues that note while reconnecting. It opens in the original pane after approval for the same account. Closing the index cancels the selection. Lock, sign-out and account changes clear previews. Previews expire after five minutes.
- Use **Keep on device** for notes you want to read offline. Downloaded copies remain usable during reconnects. Cloud-only notes need a connection to download their contents. Each address has its own browser storage.

### Release check

After confirming your recovery key is backed up, close every editor and account window. Relaunch the same installed app. Open one downloaded copy, then open a cloud-only note. Check that edits sync and the list still has one entry per linked pair. Repeat with networking disabled for the downloaded copy. No new database migration, app ID or sender configuration is needed for this Dual Doc release.

## Separate Chrome installations for Dual Doc and Queuevid

Dual Doc keeps its current install IDs. On GitHub Pages the ID, launch path and scope are `/DuelDoc/`. The branded installation uses the root of `notebook.themaptable.com`. These two addresses have different device libraries. Keep using your original address for device-only notes.

Older Pages releases of Dual Doc and Queuevid both used the shared site root for their Chrome ID. If you use both apps, apply the separate Queuevid patch to the Queuevid repository only. It changes Queuevid’s ID to `/Queuevid/`. Publish each repository separately. A Cloudflare deploy only updates the branded notebook.

1. Back up important notes, the recovery key and any irreplaceable local media before changing an installed shortcut. Do not clear browser site data.
2. After the Pages releases are live, open [Dual Doc](https://themaptable-prog.github.io/DuelDoc/) and [Queuevid](https://themaptable-prog.github.io/Queuevid/) in regular Chrome tabs. In Dual Doc choose **Appearance and app settings → Check for updates**. Restart when ready. In Queuevid check for its own update and reopen it.
3. If Chrome shows another app’s name, cancel the prompt. To inspect an old shortcut in desktop Chrome, search for the app name in `chrome://web-app-internals`. A manifest ID equal to `https://themaptable-prog.github.io/` is the legacy registration. The launch URL identifies which app that shortcut opened.
4. Install the new app from its own tab if Chrome offers it. Verify both shortcuts open the expected app. Only if the legacy shortcut blocks the new installation, remove that identified shortcut from `chrome://apps` and leave the option to delete site data unchecked. If you cannot identify the shortcut or preserve the data, stop before removing anything. Keep working installations and the branded notebook in place.
5. In Dual Doc, **App** shows the install and update address. Confirm each app launches and can reopen a downloaded item offline.

## Using the note index

The original two-pane editor runs on both hosts. Each address has its own device library. Start on the address where you already keep your drafts. Updating from v2026.12.27.10 uses the same local records, app IDs, database and encryption keys.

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

1. Open Notebook in the editor and start sign-in on the new device. Leave the requesting tab open. Select **Trust this personal device and unlock automatically** if this is a personal browser you want to use for future approvals.
2. Open the email anywhere. If the approving browser already remembers this notebook on the same hostname, compare both codes and choose **Sign in and unlock**. The requesting device opens the notebook automatically.
3. If the email offers **Approve sign-in**, compare the sign-in code and approve. Then open your notebook in an already unlocked browser, choose **Notebook → Account & devices → Approve device**, and select and confirm the code displayed on the new device. This also works from the old Worker address when moving to the branded one. If no device code appears or it expires, choose **Request device approval** to get a fresh code.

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
