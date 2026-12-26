# Connect the DuelDoc verification sender

DuelDoc sends verification emails from **themaptable@gmail.com**. The GitHub Pages editor opens the HTTPS address in `notebook-url.json`. Cloudflare hosts the Worker and D1 database. Set up the sender with the Google account that will send mail and deploy with the Cloudflare account that owns the existing Worker.

## 1. Apply the release and sync the public files

Extract the ZIP into `C:\Layaider\Repositories\DuelDoc`, merging the folders. Keep the configured `cloud/wrangler.jsonc` already on your computer. It points to the migrated database. Git ignores this file and local Wrangler state. The release includes a public `cloud/wrangler.example.jsonc` template.

From the repository root, run once before your first sync:

```powershell
git rm --cached --ignore-unmatch -- cloud/wrangler.jsonc
git check-ignore -v -- cloud/wrangler.jsonc
git status --short
```

The first command keeps the file on disk and removes it from Git’s index if previously staged or tracked. The second should show the ignore rule. Earlier commits retain their original contents. Keep local deployment settings and credentials outside any manual uploads. GitHub Pages can publish the editor files without a Cloudflare login or API token.

For a fresh deployment workstation, sign in to the Cloudflare account that owns the database. Copy `cloud/wrangler.example.jsonc` to `cloud/wrangler.jsonc` and enter the existing database ID from the D1 dashboard. The Worker expects the binding name `DB`. The configured Windows checkout can skip this step.

## 2. Prepare a Google Desktop client

1. Open [Google Cloud Console](https://console.cloud.google.com/) in a browser. Select a project dedicated to DuelDoc mail, or create one.
2. Enable the [Gmail API](https://console.cloud.google.com/apis/library/gmail.googleapis.com) in that project.
3. In [Google Auth Platform](https://console.cloud.google.com/auth/overview), configure **Branding** with the application name “DuelDoc Mail” and your support/contact email. Under **Audience**, choose **External** for a personal Gmail account. If using Testing, add `themaptable@gmail.com` under Test users. Under **Data Access**, add `openid`, the user email scope and `https://www.googleapis.com/auth/gmail.send`.
4. Under [Clients](https://console.cloud.google.com/auth/clients), create a client with application type **Desktop app**. Download its JSON to your Windows Downloads folder and rename it `DuelDoc-Gmail-Desktop.json`. Keep credentials outside the Git repository.

Google issues seven-day refresh tokens to External apps in Testing when Gmail sending access is requested. For ongoing use, move the dedicated OAuth app to **In production**, complete any verification Google requires, then authorize again. Verification email sent through Gmail appears in the sending account’s Sent folder, including the recipient and approval link. The notebook retains its ten-minute link expiry.

## 3. Grant Gmail access and deploy the updated Worker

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

## 4. Verify delivery and retire the old sender

Open the notebook at the address in `notebook-url.json` on your laptop. Enter a recipient address you can check on your phone. Confirm the message comes from **themaptable@gmail.com**, compare the device codes, then approve on the phone. The laptop should sign in. Sync your updated editor files with GitHub Pages. The included `notebook-url.json` already points to the live Worker.

The previous DuelDoc release used Resend. If `RESEND_API_KEY` appears in the secret list, after the Gmail test succeeds run:

```powershell
npx --yes wrangler@4 secret delete RESEND_API_KEY --name dueldoc-notebook
```

This removes the old credential from this Worker. If the Resend key was dedicated to DuelDoc, you can also revoke it in Resend.

## Optional branded notebook address

The default public Worker URL contains the Cloudflare Workers subdomain. It is visible in GitHub, the browser and approval links. If you want only a branded hostname displayed, attach `notebook.themaptable.com` to the existing Worker as a **Custom Domain** in the Cloudflare dashboard. This requires an active DNS zone for the domain in the Worker's account. See [Cloudflare Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/).

After the custom hostname is active, open it and verify sign-in and notebook access through it. Browser cookies and remembered keys are tied to the old origin, so have your saved notebook key available. In the `cloud` folder run `node .\connect.mjs https://notebook.themaptable.com` and sync the resulting `notebook-url.json` to GitHub Pages. Both hostnames can serve the same Worker and database.

## What is stored

The notebook uses browser Web Crypto AES-256-GCM. Each title and body has a fresh random IV per encryption. Authenticated context binds it to the account, note ID, revision and field. The random notebook key stays in the browser. The optional remembered key is a non-exportable CryptoKey in IndexedDB. Explicit Lock and Sign out remove it for that account in the current browser. Other already-unlocked tabs or devices should also be locked individually.

The Worker sees the email address when sending a link. D1 retains a keyed account identifier, hashed device and approval tokens, encrypted note fields, note IDs, revision numbers, times and rate counters. Email ownership grants a session. Reading the notes also requires the notebook key. Losing all copies of the key loses access to the saved content. No password-reset email can recover that key.

Local editor drafts retain DuelDoc’s existing local storage. Copying a draft creates an encrypted account copy when you save it. The original local draft remains on that device. Creating a note directly in Notebook avoids a plaintext editor draft. Notebook needs a connection to open and save cloud notes. An interrupted save keeps edits on screen for retry. Offline local editing in the original PWA continues as before.

Approval links expire after 10 minutes. Sessions last 30 days. Link previews can display the approval page without authorizing a device. Saving uses a revision check. If two devices edit the same note, the second can save its edits as a copy or reopen the newer note. A notebook supports up to 256 notes, each with up to 256 KiB of UTF-8 body text.

## Release checks

Use Node 24 and run `node --test cloud/test/gmail.test.mjs cloud/test/notebook.test.mjs` from the repository root. The tests use simulated Google responses and a local SQLite database. Complete the live email test in step 4 after deployment.

[Google Desktop OAuth](https://developers.google.com/identity/protocols/oauth2/native-app) · [Google refresh-token lifetime](https://developers.google.com/identity/protocols/oauth2#expiration) · [Gmail send permission](https://developers.google.com/workspace/gmail/api/auth/scopes) · [Gmail Sent label](https://developers.google.com/workspace/gmail/api/guides/labels)
