# Publish Dual Doc v2027.01.02.1

This release updates the branded editor, the Worker assets and offline cache. [RepoDeck](https://themaptable-prog.github.io/RepoDeck) keeps its link to [GitHub Pages](https://themaptable-prog.github.io/DuelDoc/). Pages still redirects in the same tab to [the installed app’s home](https://notebook.themaptable.com/). Install and update only from the branded address.

Read **Protect existing notes** and then follow **Publish from PowerShell** below. Keep existing Chrome data, the Cloudflare account, database, Gmail authorisation and Worker secrets. No new domain, mailbox or RepoDeck entry is needed.

### Device-only notes on the old address

The redirect sends no note contents, sign-in details, query strings or URL fragments. Local drafts stay in their original Chrome profile. If you need them after publishing, open [Recover device notes](https://themaptable-prog.github.io/DuelDoc/recover.html) in that same profile on the original device. Choose **Find local notes**. Download the text files you need and keep them private. On the branded site use **Notebook → Open a file**, then **Keep active document**. Compare unsynced changes with the existing cloud copy before syncing.

Recovery is read-only and never uploads files. It requires the original site data. It skips clean synced copies and does not preserve reply associations in plain text. Sign in on the branded site to get your synced copies.

### Repository layout

Keep the root index.html as the public redirect and DualDoc.png as the RepoDeck cover. Root sw.js retires the old Pages worker at its original URL. It removes only that app’s shell caches. The empty root manifest.webmanifest replaces the old install metadata when extracting on top of an existing checkout. Keep both files in the repository.

For future editor releases change cloud/editor/index.html.in, cloud/editor/sw.js.in and cloud/editor/manifest.json. The Worker build reads those sources and the shared modules at the repository root. Never commit cloud/.site or the private Wrangler configuration.

## Protect existing notes before updating

If a browser still opens your notes, keep its data intact. Save important drafts and a private recovery key before updating. Use **Notebook → Account & devices → Show recovery key** when available. Never send that key to support or put it in Git.

If email unlock is already enabled, no setup is needed. Otherwise, after updating, open the same notebook in that browser. Choose **Notebook → Account & devices → Enable email unlock** once. If the key only exists on paper or in your password manager, sign in and choose **Use my recovery key** first. Early browsers with non-exportable keys require the original recovery key to enrol. If those browsers can still read the notes, export copies while possible. A pre-upgrade notebook without a usable key cannot be recovered by email.

## Publish from PowerShell

From v2026.12.30.2 expect one new migration, 0008_editor.sql. It adds editor preferences and expiring activity signals. Upgrading from v2026.12.30.1 also requires 0007_product_search.sql. No new D1 database or mailbox is required. Update all installed copies before editing shared lists. Older clients do not understand store-level collections. Save outstanding device edits first.

1. Save outstanding local changes first. Extract the ZIP over your existing DuelDoc checkout, keeping your private `cloud/wrangler.jsonc`. The archive has no private configuration or Git history.
2. Review the included publisher and run these commands with PowerShell 7.2 or later and Node.js 24 or later.

```powershell
Set-Location C:\Layaider\Repositories\DuelDoc
Unblock-File -LiteralPath .\Publish-Notebook.ps1
.\Publish-Notebook.ps1
```

3. The publisher runs local tests, verifies the existing Cloudflare account and D1 database, and checks the pending migration list. Use **LOGIN** if Wrangler needs browser sign-in. Pick the account owning the existing notebook. **CONFIG** is offered only when the private configuration is missing. Never commit that file.
4. For the optional provider, enter **LIGHT** for a keyless trial, **SEARCH** to add your Tavily secret after publishing, or press Enter for manual mode. Verify the Worker name, domain and dry run. Confirm the pending list matches your installation. On a rerun after the migration succeeded, an empty list is expected. Press Enter to stop if anything is unexpected. Type **DEPLOY** to apply the pending migrations and publish. Verify [the version endpoint](https://notebook.themaptable.com/api/version) returns `2027.01.02.1`.
5. Verify a saved note in [the branded editor](https://notebook.themaptable.com/). Commit the public changes and push through LayAider for GitHub Pages. For an installed copy, open **Settings → Check for updates** and restart once it offers the new version. Keep site data intact.

## Document controls in 2027.01.02.1

Open the floating menu or use the divider. On shorter dividers, **…** has the other commands.

- **New** opens a title, document type and save destination. Signed-in profiles default to **Keep on device and sync**. Set **Settings → New notes** to **This device only** for a local default. Existing local notes require an explicit sync action. Signing in never uploads a backlog of local notes. New notes created before the profile loads default to local storage.
- The **cloud** shows the active document’s status in both menus. Green means synced, amber means pending or offline, blue means busy, red means review or retry. A hollow dot means local. Tap for an immediate check, to connect, or to confirm uploading a local copy. When synced, the cloud opens Notebook. The movable menu repeats the dot.
- **Close doc** leaves saved copies in Notebook. A draft asks whether to keep, discard or cancel. With tabs enabled, Close returns to a neighbouring note where possible, otherwise it leaves the other pane visible or opens a blank draft.
- **Settings → Show document tabs** adds a strip in each pane. Use + to create or open existing notes from the document picker. Swipe on a strip or press a tab to move between kept notes. The tab setting follows your profile. Tab order is local to the current browser session.
- **Settings → Show activity** and **Show cursor positions** are on by default for signed-in profiles. Each visible app tab reports one active, synced note. Other sessions on your account see activity for your notes. Current collaborators see activity for their shared notes only. Notebook shows which notes are active. A ring on the menu indicates activity elsewhere. A stronger outline means a recent edit. Text cursors appear on matching clean revisions. A cursor can be hidden independently of activity.

| Desktop shortcut | Action |
| --- | --- |
| Ctrl + Alt + N / W | New / close document |
| Ctrl + S | Save the active note or file |
| Ctrl + Alt + S | Request a sync even when up to date |
| Ctrl + K / O | Notebook / open documents |
| Ctrl + Alt + Left / Right | Previous / next tab in this pane |
| Ctrl + A / C / X / V | Select all / copy / cut / paste |
| Ctrl + Z / Y or Ctrl + Shift + Z | Undo / redo |

Ctrl + N and Ctrl + W are also handled when delivered to the editor. Chrome often takes them for its own windows and tabs. Use the Alt combinations or the buttons. On Mac use Command in place of Ctrl.

### Activity, privacy and release checks

The preferences and activity endpoint is authenticated and checks the account header. The Worker stores four profile switches and an expiring signal with opaque account, session, tab and note identifiers, revision, editing state and optional numeric cursor position. Signals contain no note title or text. They are metadata visible to the service. Signals normally refresh every 12 seconds for an open synced note, stop on hide and expire after 40 seconds. Hourly cleanup removes expired rows. Presence consumes Worker requests and D1 usage. Check account usage if many devices remain open.

Presence is advisory. Simultaneous changes can still produce a conflict. Resolve it in **Notebook → Review** before continuing. Disabling activity clears your signals when the preference reaches the server. Clients may briefly display their last received state.

1. Sign in on two devices. Create a test note and open it from Notebook on the other device. Confirm the cloud turns green and the second cursor appears on matching versions. Move to a different note and check Notebook for activity.
2. Switch the default to device only. Reopen on the second device and verify the new default. Create a local note, confirm it stays off the other device, then use the cloud and approve syncing.
3. Enable tabs, open two notes, swipe, split, and close a tab. Reopen the closed note in Notebook. In an already connected session, go offline, edit a synced copy, reconnect and confirm the update.
4. Use a shared test note to verify activity across accounts. Disable cursors and then activity. Remove a collaborator and check they receive no further signals.

## Shopping lists

Open **Notebook → New note → Document type → Shopping list**. Text remains the default. A double rule marks a shopping document in the picker. Use the selected save destination, or sync a device-only list later with **Sync this note**. A list is a single versioned, encrypted document. A new list has no example purchases, units, prices or budget. The app works offline after the editor and list have been downloaded.

### Products, stores and a shared trip

1. Open the floating menu → **Store tags → Store details & retailers**. Add the four suggested retailers together, or add your own. Use distinct list names for branches. Branch details stay in the list and are excluded from background searches.
2. Tap a name → **Prices & stores**, or swipe right on a name. Select a store. Enter any combination of a price per pack, HTTPS link, barcode, availability and stock. Use **Done**. Amounts have no currency or automatic conversion. Verify matching pack sizes and currencies. The list shows a compact price by default, using the selected store or lowest known eligible price. Adjust this in **Shopping options → Prices & swipes**.
3. Last reviewed dates and up to three previous distinct prices over the past six calendar months appear inside the product. Age alone never erases the last price. Older history entries leave the display and are eventually displaced by newer prices. **Purchase price** is optional and recorded separately per pack for this trip. A new trip clears stock, current collections and splits. Saved product links and reference prices remain.
4. Choose **Shopping plan**. Compare lowest price, reported availability, favourite stores with a tolerance, or an estimated fewer-stop plan. The fewer-stop option uses a coverage heuristic. Unknown prices and unresolved amounts are flagged. Only fully covered rows are applied to this trip. **Split quantity** also lets you allocate manually without any prices.
5. Each shopper selects their own store via the totals or groups by Tags. Enter stock including units already collected here. For eight packs with five at each store, apply five plus three. The circle at a store collects its assigned share. Tap the quantity for one. A circle on the unfiltered split item opens its store breakdown. Unassigned collections count towards the global total. Reduce a store collection in that store’s details.
6. If you find only three of five, record the three, then tap **Unavailable here**. On sync, **Short at a store** appears in the open list and another eligible store can take the remaining five. Check **Finish store** before leaving. Unavailable is for this trip. **This store does not carry it** persists. Shared updates need sync and can arrive late while offline. There are no push notifications. Competing changes to the same store may require review. Use the shared list itself, not a separate trip copy.
7. **Scan barcode** checks local matches. Choose a name and store to associate an unknown code or type a name to add one. Point the camera at an upright EAN or UPC barcode. Check the digits before saving. A manual code field also works. Camera pictures are processed locally. Only starting and confirming a search by barcode sends the digits to search. As with other list contents, saved barcodes sync with a shared list.

Swipe a name right to compare, left to snooze or restore. Swipe a category right for a plan, left to assign its items. Swipe a store right to finish, left to prepare a search. A swipe never sends a search on its own. Change the defaults under **Shopping options → Prices & swipes**. The quantity, page edge and divider retain their own gestures.

### One-off search and privacy

Open **Find products** while signed in. Select items, categories, missing links or already linked products, then choose the retailers. Custom stores without a supported retailer use manual links. Review and edit the actual terms. Avoid putting identifying details in names or barcodes. Choose **Review search** to see every outgoing query and domain. Only **Start search** submits. Identical terms for multiple branches of the same retailer use one lookup.

The service uses the [Tavily search API](https://docs.tavily.com/documentation/api-reference/endpoint/search) restricted to Coles, Woolworths, ALDI and IGA Shop Online product pages. It does not sign into shops or crawl arbitrary links. The Worker authenticates the account and reads the approved queries in order to run them. Temporary jobs are encrypted in D1 under the Worker’s existing wrapping secret. This queue is separate from the notebook. The provider receives the query and domain, with no browser cookies, email address, notebook key, branch fields or device identifiers attached. The provider processes the query under its own terms. This is not anonymous browsing. External manual searches open DuckDuckGo or store pages in the regular browser. Copy links to a private window if needed. Never save a link containing a private token.

**LIGHT** enables [keyless trial access](https://docs.tavily.com/documentation/keyless) with up to 12 combinations per batch. **SEARCH** adds a Tavily key through Wrangler’s secret prompt after publishing and supports up to 100 combinations. Use a dedicated provider key for regular use and check provider spending limits. Leave the selection blank to disable search when no key is configured. Existing keys are retained. Reselect LIGHT on each keyless deployment. Never include credentials in the repository.

A D1 job table and a once-per-minute Worker trigger process one requested lookup per tick across the service, even when the phone is closed. No new searches are scheduled, no products are checked periodically and an empty queue makes no provider requests. No Cloudflare Queue binding is needed. The app caps keyless attempts at 40 per account and 100 per deployment per UTC month, keyed attempts at 250 and 900. Provider and Cloudflare limits may stop searches earlier. A provider denial pauses the batch. One active batch per account. Reopen the same list on the device that submitted it to review results. Use **Cancel search** to stop remaining work. An already transmitted request cannot be recalled. Its late response is discarded. **Clear** removes the job before starting another search. The service expires results after 24 hours and purges them on hourly cleanup. Clear before deleting the device list if you have pending searches.

Review each candidate. An extracted number or stock hint can be stale, online-only or for a different pack. Results never confirm a local branch’s inventory, auto-replace a manual price, or silently mark a failed match unavailable. Enter a URL or price manually when no match is found. Accepted changes use normal sync and Undo. Only editors and owners manage products. Restricted shoppers can report stock, record a purchase and collect items.

### Release checks

Test with a disposable shared list on two phones. Confirm the split and shortage example above, drop one phone offline and verify separate store counts merge after reconnection. Scan a known barcode, then reopen offline. For search, submit one non-sensitive product to one retailer and review the returned URL. Test cancellation on another batch. The repository tests simulate provider responses and use SQLite locally. They do not verify live inventory, device camera performance or the operator's credentials.

Barcode decoding is bundled under the notices in ZXING-LICENSE.txt. To rebuild the decoder if needed, install @zxing/library 0.23.0 and esbuild in a development checkout, then bundle scripts/scan-entry.js to cloud/public/barcode.js with esbuild --bundle --minify-syntax --legal-comments=inline. Keep the attribution and licence in distributions.

### Shop with one hand

- The top-left icon cycles Use, Edit and Lock. Edit is preparation mode. It includes items outside this trip and exposes schedules, categories and reordering. Lock prevents changes while browsing. Use lets you collect, add, snooze and make quick changes. Hold an item name to edit inline and tap outside to save. Viewers are always locked.
- Type a name at the bottom and press Enter. Entering `3L milk` means one carton. Paste multiple lines to add several items. Tap a category suggestion to override the highlighted choice. Previous assignments and product suggestions are kept per list. The bundled word list works locally. Category identifiers are stable, so updates can add vocabulary without overwriting renamed or deleted groups. For future updates, append new built-in categories and retain the order of existing IDs.
- Tap the circle to collect the full target. A partial fill means some have been collected. A filled circle means complete. Tap it again to reverse. Tap the number to collect one more, including overcollection. Hold it for exact entry and switch to the target if needed.
- Drag the number up or down to adjust collected quantity. If the drag starts at zero and goes down, it changes the target instead. Reverse during that gesture to reduce the target. The full-height rail defaults to ten steps per phone screen. It stops at the edge. Move left for ×10, ×100 or ×1,000, then back towards the starting column to fine-tune. Horizontal movement alone preserves the current number. For a left-side quantity, move right instead. Use **Shopping options → Controls & display** for sensitivity, direction, multiplier visibility and completion delay. The target minimum is one. Drag increments can be set per list or item. Pack sizes stay in the name.
- Tap Categories or Tags to regroup. Tap the totals to filter, search, switch store, select several stores, choose a sort order, expand or collapse all or reset the view. The category header stays at the top while scrolling. Tap it to fold it. Its **•••** menu can override the list's completion filter and snooze outstanding items. Custom order is retained across alphabetical sorts. In Edit, hold a heading and drag it in Custom order or use Earlier and Later. Reordering categories with one store selected saves a walking order for that store.
- Use the floating menu for **Store tags**, **Categories**, **Previous trips**, **Same list beside** and **Shopping options**. The main cog controls the app. In an item form, **Done** saves and **Cancel** discards the form. Category suggestions scroll vertically above the input. Pin a category there or pin a store from its heading menu for successive additions. Tap the pinned chip to release it.
- Hold a heading to assign its category or tag. In Edit, release without dragging. Alternatively, choose **Assign items** in the floating menu and select rows first. A chevron shows existing membership. A tick shows your selection. Tap the destination to change it or choose add, remove or replace for tags. Select a heading for a whole group. Search, select visible items or invert visible selections. Hidden selections still count towards Apply. **Cancel** drops the batch. **Apply** saves one undoable action. Usual stores replace the trip override. Untagged clears assignments for the chosen scope.

### Undo recent changes

Tap Undo once for the latest action. Hold it for half a second, use Shift+Enter when focused or choose **Recent changes**. The panel starts at one minute. Drag down for a longer window or choose 10 seconds, 1 minute, 5 minutes or 1 hour. Each shortcut shows its action count. Tap a specific change to select it and everything newer. Check the highlighted rows. **Done** closes without changing anything. Tap **Undo** and confirm to apply. **Redo** restores that selection together until a new edit clears redo. A drag, pasted list or bulk assignment counts as one action.

The review covers the current document. Shopping actions are stored with the encrypted local copy and survive reopening. The device journal is excluded from uploads. The resulting document changes sync as usual. History is limited to the last 24 hours, up to 200 actions by default and 1 MiB per list, pruned on use. The action limit is adjustable in **Controls & display**. Clearing browser storage removes device history. The journal is separate from previous trips, and may retain recently deleted content until pruned. Filters, settings for this browser, document titles and account changes are outside this history.

Another shopper’s unrelated purchases are kept. If an affected item or setting has since changed, the app blocks that rollback. Try a shorter window or review the latest list first. A conflicting offline sync can go to **Review**. Restricted shoppers cannot undo actions that require editor access, including deleting one-off items. An undone timed reset waits for manual review before restarting the same trip.

Plain text uses its current editing session, up to 150 undo steps. A continuous run of typing may count as a single action. Paired reply changes require ordinary one-step Undo so both documents stay together.

### Quick check after publishing

1. Create a device shopping list and add three items. Collect two, then hold Undo. Tap the older collection and check the two selected rows. Cancel once. Confirm on the second attempt, then tap Redo.
2. Reopen offline and verify that Recent changes still shows the list edits. Try a quantity drag, switch scales and return for fine adjustment.
3. Open **Same list beside**. Apply a category to several items. Check both panes and reverse the batch once. Check that filters remain independent.
4. On a disposable shared list, collect different items on two devices. Let sync finish, then undo one device’s purchase. Verify the other item stays collected.

### Preparing and restoring trips

In Edit, tap a name for its schedule. Set the starting date and interval in days for a calendar schedule, days since purchase for a purchase schedule, or every N trips. Choose the recurring quantity. You can include an item early. In the totals menu, **Everything**, **Scheduled**, **Unscheduled** and **Snoozed** help review the trip. Snoozing skips this trip and brings the item back next trip. Inactive items never contribute to active totals.

Choose **Shopping options → Trip settings & reset**. Start a trip manually or choose a reset interval in hours. Zero is manual. The app checks on open, return and periodically while visible. Unfinished trips wait for confirmation unless automatic reset is enabled on this device for this list. The app does not need to run overnight. Starting a trip clears collected quantities and temporary store assignments, remembers the last stores and restores the due items. One-offs normally disappear. You can carry outstanding items forward.

History defaults to five trips. Choose zero to disable it or up to 50. Oldest records can expire earlier to keep the encrypted document within its 256 KiB limit. Restore a previous trip as a separate device list. The cloud revision history for shared notes is independent of the trip setting.

### Two panes, conversion and access

Choose **Same list beside** to use different filters in the two panes. Alternatively use the file icon to open a different shopping list or text document opposite it. Each pane remembers its own filters and folded groups on this device. Text-only reply tools require two ordinary documents.

The writing menu offers **Convert to shopping list**. It recognises one item per line, headings beginning with ##, checkboxes, a final x2 or collected/required pair, and #Store tags. Review the preview first. **View as text** is a read-only preview. Create a text copy for editing or convert in place with an automatic private backup. Linked notes, files and restricted roles offer copying where replacement is unsafe. Export and clipboard copy use readable text and omit structured settings and history.

Sharing an entire shopping list includes its stored trips, learned entries, schedules and hidden items. For a smaller disclosure use **Shopping options → Copy current trip only**, check the new private list, sync it and invite people to that copy. This is an independent list. The Shopper role can collect, snooze and add one-off items. The Worker denies changes to the reusable plan, title or trip by that role. Editors can change the plan. Only the owner manages access.

Different item changes can merge after reconnect. Competing counts may show **Check quantity**. Confirm the physical count before continuing. If the trip changed, use Review to keep a separate copy. The personal acknowledgment option keeps someone else's completed items visible in Remaining until you tap their circle. This action is local to your browser and never reverses their purchase. The short member identifier corresponds to Manage sharing. Membership and the encrypted document sync across devices. Personal layout, acknowledgment and launch preferences stay in this browser.

In **Shopping options → Controls & display**, select compact rows, larger circles, quantity placement, a preferred device list on launch or a screen wake lock if supported. An unsaved file draft takes precedence over the launch preference. The optional app badge uses the remaining count of an open preferred list on supported devices. No native widget, push reminder or background trip service is installed.

## Switch documents quickly

Tap the file icon on the divider or choose **Switch documents** from the writing menu. Choose the left or right pane, or top or bottom in the stacked layout. A tick marks the selected pane’s current note. Tap another title to open it there. Choosing a note already open opposite swaps the two panes. The picker shows device copies, cloud-only notes, pending changes, sync errors and shared roles. Cloud-only notes need a connection. **Manage** expands this same panel into Notebook.

## Sharing a note

1. Both participants need email unlock. The recipient opens **Notebook → Sharing ID & privacy → Generate receive code** and sends the code privately or shows its QR. A code expires after 15 minutes or one use. The default allows a sharing ID only between existing collaborators. You can limit incoming invitations to codes, allow anyone with your ID, replace the ID or switch invitations off. Opening a single-use invitation link is a separate voluntary action. The off setting blocks those links too.
2. The owner chooses **Sync this note** if necessary, then **••• → Share note → Enable sharing → Invite someone**. Pick **View only** or **Can edit** and enter the code. Scanning a receive QR opens the app with the code ready. For a linked pair of synced notes you own, you can explicitly include the second note with a separate acceptance. Linking text never grants access by itself.
3. Alternatively, create a single-use link or QR for one note. The first eligible signed-in account to accept gets access. Forwarding the link can give someone else that access. Use a receive code for a specific person. No unsolicited invitation email is sent.
4. Recipients open **Notebook → Requests**. Verify the sender through a trusted channel. Display names are optional and unverified. No note title or text appears before acceptance. Choose **Accept**, **Dismiss**, **Block** or **Report & block**. The sender receives no delivery, read, block or decline status. A receipt stays listed until acceptance, cancellation or expiry after seven days, even for an undeliverable invitation.
5. Find accepted notes in **Shared**. Choose **Manage sharing** to see the participants and permissions. Per-note identifiers distinguish people without disclosing addresses. Choose a name for this note if desired. The owner can refresh access, change roles or remove people. Each note supports ten people including one owner. Viewers can keep private copies. Editors can change the content but cannot grant access.
6. To transfer ownership, sign out and verify by email again. Within five minutes offer ownership to an existing participant. Choose whether to stay as an editor. The offer lasts 24 hours. Until acceptance the current owner stays in control. Acceptance transfers the one cloud note, ends all other grants and invitations, and changes the key. A former participant may request access again once per week unless blocked or requests are disabled.
7. A removal or departure changes the shared key. A downloaded copy can remain on that device, where it becomes private on the next successful sync. No one can recall copies, exports or screenshots. **Stop syncing** detaches a device copy. **Leave shared note** ends membership. Deleting a shared cloud note ends access for everyone.

### Updates, conflicts and privacy

Keep the editor open to sync. Shared lists are checked about every 5 seconds and other shared notes about every 15 seconds while the tab is visible, after edits and on reconnect. This is revision-based sync. Cleanly separated plain-text edits can merge. For overlapping edits or competing reply links, check **Review → Compare copies** and preserve your version as a new cloud note before reconciling. **History** offers up to eight prior versions available since joining, recovered as private copies. History resets on key rotation.

Note titles, text and reply data are encrypted in storage. Each shared note has a separate key wrapped for each member. The Worker can recover keys through email unlock and processes plaintext transiently for conversion, write validation and key rotation. This service-assisted design trusts the Worker and mailbox. D1 also stores sharing metadata including membership, roles, optional names, identifiers, invitations, blocks and activity times. Protect operator access. Reports record account identifiers and an offer reference for manual operator review in D1’s `share_reports` table, expiring after 30 days. There is no automatic moderation or operator alert.

After publishing, use a harmless test note with a second account to verify read-only access, editing, offline reopening and removal before inviting others. Check Worker and D1 usage as collaboration increases.

## Editor shortcuts

A new note fills the writing area. Tap the edge tab to show the second note, or pull it inward to choose how much to reveal. Tap the grip to make the panes equal. Use the chevron for **Full document** or drag the divider to either edge. The surviving note becomes active. The four-corner **Full screen** button controls browser chrome independently on supported devices. **Hide controls** leaves a small handle at the bottom to restore them.

Open the movable menu or the divider’s **…** button for the same tools. Tap outside to return to the text. Choose **Notebook** for device copies, sync and sign-in. The account panel opens inside the editor.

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
- A title marked **Cloud only · last seen** is a temporary in-memory preview. Selecting it queues that note while reconnecting. It opens in the original pane after approval for the same account. Closing the index cancels the selection. Lock, sign-out and account changes clear previews. Previews expire after five minutes.
- Use **Keep on device** for notes you want to read offline. Downloaded copies remain usable during reconnects. Cloud-only notes need a connection to download their contents. Each address has its own browser storage.

### Release check

After confirming your recovery key is backed up, close every editor and account window. Relaunch the same installed app. Open one downloaded copy, then open a cloud-only note. Check that edits sync and the list still has one entry per linked pair. Repeat with networking disabled for the downloaded copy. The app ID and sender are unchanged.

## Using the note index

1. Open **Notebook** or **Open**. Choose **New note** to create a named note with your preferred save destination, **Keep active document** to add the current document, or **Open a file** to use the original file picker. The editor still supports ordinary files and drafts. A device note saves while you type.
2. **Connect notebook** opens the account panel in this tab. Once connected, select **Done** to return to the editor and keep syncing.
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

Unlinked editor drafts use the original local storage. Device library notes use IndexedDB with a browser-local non-exportable AES-GCM key. A pane restored with a library note stores its reference in the old draft slot. The title and text of the linked note are saved in the encrypted device library. Local libraries are specific to each browser profile and site address. Sign in on the branded domain to access your existing cloud notes.

Approval links expire after 10 minutes. Sessions last 30 days. Link previews can display the approval page without authorizing a device. Saving uses a revision check. If two devices edit the same note, the second can save its edits as a copy or reopen the newer note. A notebook supports up to 256 notes, each with up to 256 KiB of UTF-8 body text.

## Release checks

Use Node 24 and run `node --test cloud/test/*.test.mjs` from the repository root. The tests use simulated Google responses and a local SQLite database. Complete the two-device sign-in check above after deployment.

[Google Desktop OAuth](https://developers.google.com/identity/protocols/oauth2/native-app) · [Google refresh-token lifetime](https://developers.google.com/identity/protocols/oauth2#expiration) · [Gmail send permission](https://developers.google.com/workspace/gmail/api/auth/scopes) · [Gmail Sent label](https://developers.google.com/workspace/gmail/api/guides/labels)
