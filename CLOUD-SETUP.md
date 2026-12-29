# Publish DuelDoc Notebook

## Protect existing notes before updating

If a browser still opens your notes, keep its data intact. Save important drafts and a private recovery key before updating. Use **Notebook → Account & devices → Show recovery key** when available. Never send that key to support or put it in Git.

If email unlock is already enabled, no setup is needed. Otherwise, after updating, open the same notebook in that browser. Choose **Notebook → Account & devices → Enable email unlock** once. If the key only exists on paper or in your password manager, sign in and choose **Use my recovery key** first. Early browsers with non-exportable keys require the original recovery key to enrol. If those browsers can still read the notes, export copies while possible. A pre-upgrade notebook without a usable key cannot be recovered by email.

## Publish v2026.12.29.3 from the existing Windows checkout

This GitHub ZIP contains the editor for both addresses. A push updates GitHub Pages. The branded address serves its own assets through the Worker and needs a deployment. Upgrading from v2026.12.29.2 uses the same database, encryption keys and email settings. There are no new database migrations in this release.

1. Save outstanding local changes first. Extract the ZIP over your existing DuelDoc checkout, keeping your private `cloud/wrangler.jsonc`. The archive has no private configuration or Git history.
2. Review the included publisher and run these commands with PowerShell 7.2 or later and Node.js 24 or later.

```powershell
Set-Location C:\Layaider\Repositories\DuelDoc
Unblock-File -LiteralPath .\Publish-Notebook.ps1
.\Publish-Notebook.ps1
```

3. The publisher runs local tests, verifies the existing Cloudflare account and D1 database, and checks the pending migration list. Use **LOGIN** if Wrangler needs browser sign-in. Pick the account owning the existing notebook. **CONFIG** is offered only when the private configuration is missing. Never commit that file.
4. Verify the domain, version and dry run. From v2026.12.29.2 expect no pending migrations. **DEPLOY** publishes the Worker and editor. For an older installation, review pending migrations separately before deploying. Keep the original notebook wrapping secret. Check [the version endpoint](https://notebook.themaptable.com/api/version) for `2026.12.29.3`.
5. Verify a saved note in [the branded editor](https://notebook.themaptable.com/). Commit the public changes and push through LayAider for GitHub Pages. For an installed copy, open **Appearance and app settings → Check for updates** and restart once it offers the new version. Keep site data intact.

## Editor shortcuts

A new note fills the writing area. Tap the edge tab to show the second note, or pull it inward to choose how much to reveal. Tap the grip to make the panes equal. Use the chevron for **Full document** or drag the divider to either edge. The surviving note becomes active. The four-corner **Full screen** button controls browser chrome independently on supported devices. **Hide controls** leaves a small handle at the bottom to restore them.

Open the movable menu or the divider’s **…** button for the same tools. Tap outside to return to the text. Choose **Notebook** for device copies, sync and sign-in. Use the branded site for the integrated account panel. Chrome stores the Pages and branded editors separately. Keep a copy of drafts on the old site.

Use **Compare notes** to choose existing notes or **Start a new message and reply** to make a pair. **Appearance and app settings** contains themes, fonts, offline updates and the movable menu switch. Styling inserts plain-text Markdown and offers a preview.

### Linked replies

- Choose **Replies** to protect the reference and show instructions above both notes. You can dismiss each hint independently. Turn Replies off to see the plain notes. Existing links remain available when you turn it back on.
- Select one passage in each note, in either order, then choose **Link reply** once. Ctrl or Command + Enter does the same. With only a message selected, the editor opens an empty answer or goes to its existing answer. Tap a highlighted passage to jump to the corresponding answer.
- To assign existing text to the current passage, select the answer text and choose **Link reply**. Displaced text stays below the linked sections. Drag the dotted handle on an unlocked passage to move it with its reply. The menu also offers **Move earlier** and **Move later**. The dashed break separates free text.
- The chain beside an answer unlinks it and keeps its text. **Undo** reverses a paired change in both open notes. Undo intervening edits first. If you delete the source, choose **Relink** below the replies, select a replacement passage and press **Link reply**.
- The menu lets you copy a selection from either note or both together. You can insert the other selection at the active caret, replace the active selection or clear the highlights. Highlights are temporary. Only linked passages are saved with the notes.
- **Copy reply** includes free text after the replies. Plain-text exports contain no link metadata. Save both notes on the device to retain links and sync both separately to reopen them as a pair elsewhere. Linking alone never uploads the other document.

## Connection and cache recovery

- On the branded site, choose **Appearance and app settings → Refresh app files** or open [the repair page](https://notebook.themaptable.com/repair) in the same Chrome profile after publishing this release. Click **Refresh app files** and wait for the version confirmation. Then reopen the editor. This refreshes Dual Doc’s offline files without removing cookies, device copies or saved keys. It cannot bring back data already erased.
- If the version endpoint also fails with a hostname error, try a different network and retry once the hostname resolves. Repair needs an online connection. Keep the installation and site data in place.
- A pending request lasts ten minutes. The requesting tab can resume after reload with session storage. A different tab cannot complete the waiting sign-in using the email link alone. Choose **Check approval** in the original tab if needed. After verification the requesting app loads the encrypted index before reporting **Notebook ready**. The initial unlock can retry up to three times within two minutes after a lost response. Use **Connection help → Copy safe status** to diagnose a stalled request. If storage is blocked, keep the tab open. Return to the original requesting browser after approval. The browser that reads the email may be a different device.
- If you lose the connection while opening the email, reconnect and choose **Retry connection** if needed. Approve only after comparing the codes. If you refreshed the email approval page, reopen the original link. It is single-use. If the link was already approved, return to the requesting device before starting another request.
- During an outage, downloaded copies remain available. The app caches only public files. Live sign-in, device approval and downloads still need the notebook service.

## Reopening the notebook

- Update from **Appearance and app settings → Check for updates → Restart to update**. If the restart button is already there, use it directly. Keep your existing installation and browser site data.
- On **notebook.themaptable.com**, the editor checks the current session on launch. With a valid login and a remembered, verified key, it opens the cloud connection directly. You can hide **Account & devices**, close the email confirmation page and tap **Done** in Notebook. Keep the editor tab open for live sync. If you see **Unlock notebook**, select **Unlock by email**. Choose **Remember me on this personal device** only on a private browser. A signed-out or expired session requires email approval.
- On **GitHub Pages**, connect once after the upgrade. Choose **Open sync window** to start a separate account window. You can minimise it. Closing it pauses sync and keeps your device copies available. Choose **Connect this editor**, then **Return to editor** and leave that window open for live sync. If Chrome blocks the window, allow pop-ups for the editor and retry. **Open** always lets you browse device copies without launching that window.
- A title marked **Cloud only · last seen** is a temporary in-memory preview. Selecting it queues that note while reconnecting. It opens in the original pane after approval for the same account. Closing the index cancels the selection. Lock, sign-out and account changes clear previews. Previews expire after five minutes.
- Use **Keep on device** for notes you want to read offline. Downloaded copies remain usable during reconnects. Cloud-only notes need a connection to download their contents. Each address has its own browser storage.

### Release check

After confirming your recovery key is backed up, close every editor and account window. Relaunch the same installed app. Open one downloaded copy, then open a cloud-only note. Check that edits sync and the list still has one entry per linked pair. Repeat with networking disabled for the downloaded copy. The app ID and sender are unchanged.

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

### Split controls

The first split is side by side. The layout icon switches to stacked notes and back. The editor remembers the size for each orientation. Arrow keys resize a focused divider, Enter or Space equalises it and Home or End collapses a pane. The arrows exchange positions while preserving the reference and reply. Use **Compare notes → Swap roles** to change the reference. The chain scrolls both notes by document progress. Turn on **Follow passages** in Replies to align linked blocks when scrolling. On shorter dividers the remaining actions are in **…**.

## Copies and privacy

- **Stop syncing** separates the copies. **Remove from device** removes the device copy, including any changes that have not been uploaded. **Delete from cloud** removes the online copy and retains downloaded copies.
- The device library is available to anyone using this browser profile, including offline. **Lock** forgets the cloud key but leaves those copies. Ordinary file drafts also stay in browser storage.
- **Account & devices → Sign out** keeps downloaded copies by default. To remove fully synced copies, select **Remove fully synced copies from this editor** in the sign-out dialog while connected. Keep the editor open until it displays the result. Cleanup uses a fresh cloud revision list and only affects the connected editor address in this browser profile.
- Unsent edits, conflicts, missing or changed cloud revisions, device-only notes, other accounts, exported files and copies at other addresses stay in place. Check the **Device** list after sign-out, especially on a shared computer. Close any other tabs that still display private notes.
- The ordinary sign-out option remains available without removal if the revision check fails. Keep your recovery key or a trusted device available.

## Open an existing notebook on another device

1. Open **Notebook → Connect notebook** or **Unlock notebook → Unlock by email**. Enter the email used to sync these notes. New notebooks use email unlock by default.
2. Open the email in any browser and approve only if the code matches the original request. Return to the requesting browser. The email reader never receives the notebook key. Verification and unlock do not require another device.
3. Select your synced note. If you choose **Remember me on this personal device**, that browser can reopen the notebook during its session. For a temporary login request a fresh email after closing or reloading the editor. Downloaded device copies remain available locally.
4. As a backup, you can use your recovery key or choose **Recovery options → Request device approval** and select the matching request from **Account & devices → Approve device** on a trusted browser.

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

The notebook uses browser Web Crypto AES-256-GCM. Each title and body has a fresh random IV per encryption. Authenticated context binds it to the account, note ID, revision and field. For optional backup pairing, browsers encrypt the notebook key for each requesting device using its temporary RSA-OAEP public key. The Worker relays the encrypted key. The receiving browser holds the private key in tab memory. When you choose to remember a notebook, IndexedDB stores the recovery key encrypted with a browser-local, non-exportable AES key. Explicit Lock and Sign out remove it for that account in the current browser. Other already-unlocked tabs or devices should also be locked individually.

The Worker sees the email address when sending a link. D1 retains a keyed account identifier, hashed device and approval tokens, encrypted note fields, note IDs, revision numbers, times and rate counters. Each device transfer stores a temporary public key and, after approval, an encrypted envelope. Requests expire after ten minutes. For enrolled notebooks, a freshly approved email grants one unlock to the requesting browser for up to ten minutes. The Worker receives the notebook key over HTTPS during setup, checks the existing proof and stores it in D1 encrypted with AES-GCM under a separate Worker secret. It can decrypt this key. This is service-assisted encryption. Control of the mailbox or the service can give access to enrolled notes. Neither the key nor any note appears in the email. Older notebooks keep their existing client-only keys until the owner opts in.

Unlinked editor drafts use the original local storage. Device library notes use IndexedDB with a browser-local non-exportable AES-GCM key. A pane restored with a library note stores its reference in the old draft slot. The title and text of the linked note are saved in the encrypted device library. Local libraries are specific to each browser profile and site address. The cloud account and encrypted notes are shared across both addresses.

Approval links expire after 10 minutes. Sessions last 30 days. Link previews can display the approval page without authorizing a device. Saving uses a revision check. If two devices edit the same note, the second can save its edits as a copy or reopen the newer note. A notebook supports up to 256 notes, each with up to 256 KiB of UTF-8 body text.

## Release checks

Use Node 24 and run `node --test cloud/test/gmail.test.mjs cloud/test/notebook.test.mjs cloud/test/pwa.test.mjs` from the repository root. The tests use simulated Google responses and a local SQLite database. Complete the two-device sign-in check above after deployment.

[Google Desktop OAuth](https://developers.google.com/identity/protocols/oauth2/native-app) · [Google refresh-token lifetime](https://developers.google.com/identity/protocols/oauth2#expiration) · [Gmail send permission](https://developers.google.com/workspace/gmail/api/auth/scopes) · [Gmail Sent label](https://developers.google.com/workspace/gmail/api/guides/labels)
