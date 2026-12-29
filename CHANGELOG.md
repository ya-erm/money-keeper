# Changelog

## 2.50.2 - 2026-12-29

- You can set a wallet savings goal without a deadline or remove the date from an existing goal.

## 2.50.1 - 2026-12-29

- Choose Accounts or Wallets as the start screen in wallet settings.
- Wallets show matching same-currency transfer amounts once. Operation titles now have consistent spacing around the arrow.

## 2.50.0 - 2026-12-28

### Added

- The main currency now syncs across devices. The first device to sync an existing preference sets the workspace currency. Individual participant currencies still take priority.

## 2.49.2 - 2026-12-28

### Fixed

- The Total balance and Income / Expenses charts now include the current month. Previous months remain visible even before the first transaction of a new month.

## 2.49.1 - 2026-12-28

### Fixed

- Expanding the exchange rate warning in the analytics header now scrolls the overview back to the warning.

## 2.49.0 - 2026-12-26

### Changed

- Desktop pages now share three fixed-width columns for navigation, lists, and details, keeping the layout stable between pages.
- Settings and analytics pages open alongside their section overview on wide screens.

## 2.48.2 - 2026-12-26

- Participants and debt contacts can choose initials, an icon or a photo with a custom background. Photos are cropped to 512 × 512 and stored privately as WebP at quality 95.
- Preview avatar colors and initials in the picker and drag or zoom a photo before applying the circular crop.

## 2.47.3 - 2026-12-26

### Added

- Tap the rate on an account card to estimate monthly and yearly interest on deposits and savings. Deposits show the term above the balance at maturity. Estimates stay hidden while the balance is hidden.

## 2.46.5 - 2026-12-26

### Fixed

- Serbian NIS fuel receipts now populate purchase items when a tax label wraps across printed lines. Fractional quantities, prices and totals are preserved and checked against the receipt amount.

## 2.46.4 - 2026-12-26

### Fixed

- Operation titles and place names use the space up to the amounts. The arrow between names takes less room when space is tight, and wallet shares stay visible.

## 2.46.3 - 2026-12-26

### Changed

- On the Analytics overview, the exchange rate warning collapses into a button on the left of the header. Tap it to reopen the warning.
- The account chart now shows just the amount in the center until you select a slice. Removed the note below the chart.

## 2.46.2 - 2026-12-26

### Added

- Collapse the missing exchange rate warning into a round button beside the category chart. Tap it to show the warning and set a rate. The animation respects reduced motion settings.

## 2.46.1 - 2026-12-26

### Fixed

- Analytics now refreshes when exchange rates load. When a rate is missing, category totals show a dash instead of a false zero. You can set the missing rate directly in analytics.

## 2.46.0 - 2026-12-20

### Added

- Choose from 24 category colors with white icons or pick a custom shade. The chart always uses colors. Turn on colored category icons in Settings → Appearance to use them in lists and forms. Amounts and percentages share one line, and chart grids align with calendar months.
- Explore spending and income on a separate category chart. Swipe between months and tap a slice to see the underlying transactions. Wallet distribution bars sit just below the category names without making the rows taller.
- The category menu brings together the view, wallet filters and amount visibility. Tap the month or the income and expense selector inside the chart to change them.
- Without a selected participant, category analytics remembers the wallet selection and distribution bars for each workspace on this device. Closing the filter by touch no longer highlights the menu button.
- For periods up to 31 days, the balance chart keeps dates horizontal and shows the full date in the tooltip.
- With colored icons enabled, enter a hex color in the category editor or tap the swatch for the palette.
- API tokens now appear at the end of the Account section in Settings.
- Preview wallet outlines on operation icons in Settings → Appearance.
- Category chart slices change size smoothly even when categories swap places between months. Icons stay hidden on small slices during the transition. The list collapses to the selected category and expands on a second tap. Both transitions respect reduced motion.
- Category and account analytics open with a ring chart by default. When wallets are enabled, category rows show wallet shares automatically. Saved preferences still apply.
- Switch account charts from the header. The outer ring shows groups and the inner ring shows their accounts.
- Sorting accounts without a selected participant saves the shared order. About and debugging links now share one section in Settings.
- Select custom dates for balance and income/expense charts. Long periods use horizontal month and year labels. One button cycles through comparison lines, paired bars and net income bars.

## 2.45.2 - 2026-12-20

### Fixed

- Shared payments now use the available space for the location name before shortening it. Tags stay close to the preceding text.

## 2.45.1 - 2026-12-19

### Changed

- Archiving an account now requires confirmation. You can save edits to an archived account without restoring it.
- The account name label sits above the input. The archive status now appears above the Delete and Restore buttons.
- Account cards show the account type below the name, before tags. Interest rates and deposit terms stay at the bottom.
- Confirmation dialogs now place Cancel on the left and the action on the right.

## 2.45.0 - 2026-12-19

### Added

- Group accounts in analytics automatically by currency or account type. Accounts without a type remain visible in their own group. Choose a personal color for each currency and account type.
- In the manual editor, search accounts and assign each one to a single group. Filter unassigned accounts to see which ones still need a group. Each account shows its balance in its own currency.

## 2.44.0 - 2026-12-19

### Added

- Choose from eight account types with distinct icons and record the annual interest rate on a savings account or term deposit. Deposits also support opening and maturity dates, a term in months and automatic renewal. These details appear on the account card and do not change balances or create transactions.
- The account editor opens full screen on phones. Save from the header or the full-width button at the bottom. The account list shows a shorter rate label.

### Changed

- Set a consistent 10 px gap between account, debt, wallet, participant, exchange rate, saved place and analytics cards. The Participants setting now uses an outline icon.
- Account icons keep a contrasting color against their background when switching themes.

## 2.43.4 - 2026-12-19

### Changed

- The main settings page now shows the name of the selected participant.
- Wallet settings show two columns on desktop and one on mobile, including archived wallets.

## 2.43.3 - 2026-12-19

### Fixed

- Category analytics show the amount counted toward the category alongside the full payment. Debts and repayments with no personal share stay visible with a zero amount, including in categories that total zero.
- When filtering categories by wallet, each operation shows the selected wallets’ share and lists the full payment separately if the amounts differ.

## 2.43.2 - 2026-12-18

### Changed

- The exchange rate list now shows currency icons in group headings and next to both currency codes on each card.

## 2.43.1 - 2026-12-15

### Changed

- When there are no active participants, wallet cards and lists hide owner labels and icons, and the wallet form hides the owner field. Existing assignments are preserved.

## 2.43.0 - 2026-12-15

### Added

- Convert currencies within a wallet in one entry. Use saved rates to cover a negative balance or enter both amounts manually. Account balances, income and expenses stay unchanged.
- Use Reallocate on the wallet card to open the form. Switch between reallocation and conversion when creating or editing an entry.
- Swap the source and destination on wallet reallocations and bank transfers. Amounts and wallet shares stay with their accounts.

### Changed

- Wallets now outline operation icons in wallet colors by default. Turning off outlines in wallet settings keeps them off even when you re-enable wallets.
- Wallet history shows Virtual transfer or Virtual conversion below the wallet or currency pair. Comments appear on a separate line.
- Reallocations to or from unallocated funds require a matching account. Conversions require one account per currency, so both changes appear in the account breakdown. No account is needed between two wallets.

## 2.42.0 - 2026-12-15

### Added

- One searchable currency picker for accounts, exchange rates, operations, debts, wallets, and participant settings. It includes a currency directory, custom codes, and the five most recent selections.
- The currency picker fills the screen on phones and shows circular flags in the directory.

### Changed

- The currency picker lists current currencies and displays their names in regular weight with an initial capital. Precious metals and accounting units are excluded from the list.
- Cryptocurrencies have a separate tab. Currency fields show the selected currency icon, and search has a magnifying glass.
- The picker uses the same title and search styles as other screens. Built-in cryptocurrencies have distinct logos. The back and add buttons are in the header. Exchange-rate fields display their icons in larger circles, with the Material Icons exchange symbol in empty fields.

### Fixed

- Account forms use readable text colors in dark mode.
- The account form stays hidden behind the currency picker while the mobile keyboard is open.
- Opening the main currency picker and returning to the form no longer draws a focus ring around the heading or modal.

## 2.41.0 - 2026-12-13

### Added

- Category analytics can filter by wallet shares, including unallocated amounts, and show each category's wallet distribution as a colored bar.
- Wallet settings let you choose the color used in category analytics. Distribution bars appear when multiple wallet options are selected.
- Category analytics remembers each participant’s wallet selection and distribution setting. Wallet icons use their configured background color, with a live preview in the create and edit forms.
- Wallet settings can enable proportional wallet-colored outlines around category icons in operation lists.
- Selecting a category in analytics shows a collapsible breakdown of its amounts and percentages by wallet.

### Changed

- Wallet settings show wallet cards in one column on mobile.
- Category breakdown headings are bold, with even spacing when collapsed.

## 2.40.3 - 2026-12-10

### Fixed

- The system color swatch in the account form has a visible outline, including when its color is white.

## 2.40.2 - 2026-12-09

### Changed

- Account forms default to a white icon background. Both creating and editing an account put the icon beside the outlined name field, with currency on the next row.

## 2.40.1 - 2026-12-09

### Changed

- The new account form places the icon to the left of the name field, with currency on the next row.
- Category forms also place the icon to the left of the name field.
- The account form previews the selected background color on the icon as the color changes.

## 2.40.0 - 2026-12-09

### Added

- Accounts have a dedicated icon picker with 130 built-in suggestions and a custom icon name field with a live preview and a link to Iconify.

## 2.39.2 - 2026-12-09

### Fixed

- The QR scan button updates immediately when the account setting is saved. Creating an account on the accounts screen opens its card and shows the button if enabled.

## 2.39.1 - 2026-12-02

### Fixed

- Active recurring operations show their next date again, with a warning when it is in the past. Completed recurring operations keep the next date hidden.

## 2.39.0 - 2026-12-02

### Added

- API tokens can have an optional name. Set it when creating a token or rename an existing token in settings.

## 2.38.1 - 2026-12-01

### Fixed

- Added consistent spacing around operation metadata separators between places, debt details and shared-wallet participants.

## 2.38.0 - 2026-12-01

### Added

- Unallocated funds have a dedicated computed wallet card with expandable currency/account breakdowns. New allocations track the selected real account; older transfers remain explicitly unattributed until clarified.

- Wallets can have an optional savings goal with an amount, currency and target date. Cards show progress using current balances in all currencies and saved exchange rates, including cross rates; missing rates are shown explicitly. Goals sync with wallets and are included in JSON backups. Hidden balances also hide goal amounts and progress.

### Fixed

- Wallet owner captions distinguish personal and shared wallets with person and shared-participants icons aligned slightly above the text.

- Savings wallets also show a piggy-bank indicator without a background or border over their selected icon on cards and in wallet selectors. The target date is right-aligned with a concise “by” caption.

- Wallet cards keep the same fixed height as account cards, including savings goals and the unallocated card; savings progress uses a compact layout.

- Fixed query-only navigation updates when swiping wallet cards and prevented card scrolling from interrupting a link navigation.

## 2.37.5 - 2026-11-29

### Fixed

- Receipt item loading continues after Fill operation and updates the draft or saved operation when it finishes. Late details preserve non-empty comments, manual item edits and accounting fields, and do not update deleted operations or operations using another receipt.

## 2.37.3 - 2026-11-26

### Added

- Settings offer Light, Dark and System themes. System follows device changes immediately, including the startup screen; existing explicit light/dark preferences are preserved.
- Theme and language selection share the same dialog with selection marks and Cancel / Accept actions. Theme options show text without pictograms. Pending theme changes apply only after acceptance.

## 2.37.2 - 2026-11-26

### Added

- Import / Export accepts JSON backup files from the device, previews their contents and counts, and imports only after confirmation. Pasting JSON remains available. Invalid files show an error, and editing the input clears an outdated preview.

## 2.37.1 - 2026-11-26

### Fixed

- Wallet transfer actions are named Transfer. New transfers start from the current wallet and require an explicit destination choice, including unallocated funds.

## 2.37.0 - 2026-11-23

### Added

- Compact wallet allocation presets use participant names, shared spending and a custom-settings option. Custom shares have wallet-icon selectors, clearable amounts and delete controls.
- Payments may be partially allocated; the remainder stays unallocated. Currency conversion preserves the unallocated proportion and zero-value shares are omitted from saved history.

## 2.36.7 - 2026-11-23

### Changed

- Account and wallet sorting toolbars slide between search and sorting controls. Toggling sorting off prompts to save or discard a changed order; dismissing the dialog keeps the draft.

## 2.36.6 - 2026-11-23

### Changed

- With wallets disabled, navigation shows Debts, Categories, Accounts, Analytics and Settings.
- Wallet enablement has a smaller, closely grouped explanation describing savings goals and monthly budgeting.

## 2.36.5 - 2026-11-23

### Changed

- Removed participant-specific account/wallet hiding and its sorting controls. Earlier visibility preferences are ignored in cards, selectors, default allocations and startup; personal order remains synchronized.

## 2.36.4 - 2026-11-23

### Fixed

- Wallet currency selection stays centered in the visual viewport above the mobile keyboard, follows viewport panning/resizing, and scrolls internally when space is limited.

## 2.36.3 - 2026-11-23

### Changed

- Reallocation uses the same date/time inputs as operations, with a full-width Save button at the bottom and Back navigation instead of Cancel.
- Expanded wallet icon suggestions from 16 to 50 to fill the mobile picker with more savings, home, travel, shopping and hobby choices.
- Shared operations show an outlined participant icon and rounded percentage ratios (50/50, 37/63). Percentages total 100; tags no longer have a middle-dot prefix.

## 2.36.2 - 2026-11-22

### Added

- Wallet reallocation has its own page with wallet preview selectors, recent currency badges and editable date/time.
- Wallet cards open the editor directly. Wallet icons support bundled suggestions and custom Iconify sets.
- Wallet settings explain virtual wallets immediately below the enable switch.

## 2.36.1 - 2026-11-22

### Added

- Participant selection uses a compact “On this device” label and dropdown on the same row.
- Dark theme uses a moon icon in Settings.
- Account and wallet order/visibility are configured in their list pages for the selected participant. Wallets have an account-style list with drag sorting and explicit visibility controls; profile editing no longer duplicates these settings.

## 2.36.0 - 2026-11-22

### Added

- Optional virtual wallets with multiple currencies, named participant profiles, synchronized personal account/wallet order, visibility, display currency and default allocation presets.
- Wallet operation lists share the account counter and daily headers, show daily expense shares by currency, and provide a create-wallet shortcut in the header.
- Manage wallets as cards with an options menu. Create and edit wallets on separate pages; archive, restore and confirm deletion from the editor.
- Settings are organized into Interface, Common and Account sections, followed by integrations and app tools. Every setting has a recognizable icon.
- Shared payments use a two-person icon in the metadata line after debt participants, instead of an extra line of wallet names and amounts. The same silhouette identifies Participants in settings.
- Participants have a device-profile dropdown and an avatar list highlighting the current selection. Each row opens a separate editor; confirmed deletion preserves wallet and contribution history.
- Main currency is configured once in Settings and saved to the selected participant for synchronization. Recently used currency badges stay in one horizontally scrolling row; reopening the dialog refreshes its value.
- Allocate real payments across wallets, split equally or enter exact shares. Allocate both sides of a currency exchange using the recorded bank amounts and deterministic rounding.
- Internal wallet transfers, unallocated balances by currency, shared savings contributions and returns, and wallet history linked to the original payments.
- Wallet-first startup and expense/receipt QR shortcuts for the selected participant. Categories are available in settings; enabled wallets occupy the central menu position.
- Include participants, wallets, transfers and enablement in synchronization, encrypted journals, snapshots, compaction and JSON backups.

### Fixed

- Keep two decimal places for RSD accounting even when the runtime's currency formatting defaults to whole dinars.

## 2.35.9 - 2026-11-26

### Improved

- Receipt scans retain the store address and city as hidden operation metadata and reuse the most recent saved location from receipts at the same address in the current workspace. Manual location choices and clearing are preserved; scans of another branch do not keep a previous receipt's suggestion.

## 2.35.8 - 2026-11-22

### Fixed

- Category icon selection uses a single browser history step. Back, recommended icons and Continue for custom icons return to the category draft without conflicting navigation; direct links also close correctly.

## 2.35.7 - 2026-11-17

### Fixed

- Repayments can exceed the outstanding debt in either direction. The excess becomes the opposite balance while keeping a single linked or newly created payment; the form previews who will owe the difference. Manual repayments support the same behavior.
- Debt history uses the same spacing between text lines as the operation list.

## 2.35.6 - 2026-11-17

### Fixed

- Serialized journal synchronization and acknowledge only the uploaded batch, preserving contacts, debts and operations added during an upload and pending changes from other workspaces.
- Advance the synchronization cursor only after downloaded data is saved locally. Keep conflict retries durable and avoid skipping changes from other devices when an upload response reports a newer server head.

## 2.35.4 - 2026-11-16

### Improved

- Debt filters stay on one line and scroll horizontally when space is limited.
- Debt balances, contact history and participant balances follow only the global Hide amounts setting. Hiding an individual account no longer hides debts.

## 2.35.3 - 2026-11-16

### Improved

- The bottom action on Debts adds a debt entry. New contacts are added from the participant picker.
- Debt filters use compact chips that fit within two rows on mobile.
- Local nested screens add browser history steps, so the system back gesture returns to the parent screen without losing its draft. Routed operation editors retain their existing history step.

## 2.35.2 - 2026-11-16

### Improved

- Debts and contacts share one screen, including settled contacts, new contacts and an archive filter. The old contact directory URL redirects to Debts.
- Contact history has its own page header and retains the main navigation. Nested screens cover the pinned iOS header correctly.
- Operation metadata uses uniform compact spacing between location, debts and tags.

## 2.35.1 - 2026-11-16

### Improved

- Debt entries remember the last used currency for the current workspace and offer a currency button with input and recent suggestions.
- Existing payments can be selected across currencies and directions; selection fills the debt amount, currency and direction. Partial amounts remain editable, and linking preserves the original payment.

## 2.35.0 - 2026-11-15

### Added

- All debt entry points use one form with debt / repayment type and direction. Repayments explicitly select who repaid whom. Account selection reuses the operation picker with icons and balances, filtered to the entry currency.
- Field labels in debt and contact forms use the shared component and a consistent style.
- Contact rows use chevrons to open details, with editing in the contact header. Add contact sits below the list and is also available as a header plus; the empty archive has its own message.
- Existing payments are selected on a separate screen using the operation list, date groups, full-list search and pagination. Linking preserves the original payment without creating duplicates.
- Debt portions can use a different currency from the account. Tap the currency inside a participant's amount to choose it with recent currency suggestions. Personal analytics use the payment's recorded exchange amounts or a manually entered personal share.
- Operation rows keep location, debts and tags in a single third line. Debt contacts show their note below their name.
- The system debt payment category uses the same person-and-banknote icon as the Debts menu item.
- Account payments created from Debts can choose a category. Fully allocated debt payments default to the debt category when none is selected; payments with a personal portion require a regular category. Manual history entries are marked “(no operation)”.
- Debt history rows follow the operation layout: category or manual entry type, comment, then account or additional details.
- Debt contacts and a new-record shortcut live in the header; filters collapse behind a button beside search. Contact selection uses consistent contact labels, and debt forms no longer ask for a due date.
- Private debt accounting with separate, searchable contacts, renaming and archiving. The participant picker shows contacts with avatars and outstanding balances per currency, recent people first, and can add a new contact without leaving an expense.
- Split an expense into exact amounts owed by other people and your own share. Personal expense analytics use only your share while account balances retain the full payment.
- Add debt participants directly from additional parameters. Participants have avatars and a red remove action; no checkbox or separate debt type selector is needed. Income / expense direction determines the balance change, and your share is shown only for partially shared expenses.
- Record loans and starting debts in either direction, and full or partial repayments. Link existing bank operations without creating duplicates; only the debt portion is excluded from personal income and expenses.
- Add a debt or repayment from a contact card, including repayments without an account operation. Contact editing lives in the header, and debt deletion uses the app confirmation dialog.
- Debt history, separate balances per currency, and backup / synchronization support for contacts, debts and payment links. Select a history row to edit its record or linked operation; manual records can be deleted from their editor.
- Contacts can store grammatical gender or plural form for Russian debt labels. Debt history shows category icons and groups entries by date; operation rows mark participants with the debt icon and abbreviate the personal share to “Me:”.

## 2.34.0 - 2026-11-05

### Added

- Accounts can show a camera / QR code shortcut beside Add in their operations list. Enable it in the account settings to open the receipt scanner with that account selected, then review and save the operation. The preference is off by default and is preserved in synchronization and JSON backups.
- When the operations header is too narrow for the labels, QR and Add automatically become camera and plus icons with accessible names and tooltips. Labels return as soon as there is enough room.

## 2.33.1 - 2026-11-05

### Fixed

- Updated affected transitive minimatch dependencies to 11.0.1 for CVE-2026-118764, retaining the unaffected 3.x dependency for compatibility with legacy ESLint configuration.
- Updated the Vercel tracing dependency glob to 14.0.2 for CVE-2026-118773.
- Explicitly selected the supported Node 24 runtime for Vercel functions, so builds on Node 26 do not fail during automatic runtime detection.
- Restored browser tests by installing the pinned pnpm version directly in the Playwright container, which no longer includes Corepack.

## 2.33.0 - 2026-10-29

### Added

- Receipt scans now keep the organization name (not the branch) as hidden operation metadata and reuse the latest matching operation’s comment and available category in the current workspace. Manual edits are preserved; organization metadata survives editing, copying, synchronization and JSON backups.

### Fixed

- Opening an operation edit link directly no longer fails during server rendering.
- Operation edits finish saving locally before navigating back, so receipt metadata and manual changes survive leaving the page.

## 2.32.4 - 2026-10-27

### Fixed

- Migrated to SvelteKit 3 and updated compatible dependencies, preserving reactive navigation and offline startup. Updated the Node Docker build and Playwright image.
- Wait for new accounts and operations to be saved locally before closing their forms, so an immediate reload retains them.

## 2.32.3 - 2026-10-26

### Fixed

- Improved dense receipt QR reading with a local ZXing-C++ decoder in a worker, higher camera resolution and continuous focus where supported. Scanning preserves more image detail and tries overlapping photo regions; the previous decoder remains available as a fallback.

## 2.32.2 - 2026-10-22

### Added

- Added a “Manually” link beside the receipt URL field in the QR scanner, opening the Serbian tax authority's manual verification page in a new tab.

## 2.31.0 - 2026-10-17

### Added

- Added a button to show or hide the password on the login screen.

## 2.30.1 - 2026-10-17

### Fixed

- Pinned the mobile Safari header to reduce iOS status-bar blur bleeding into its controls.

## 2.30.0 - 2026-10-17

### Added

- Added Serbian fiscal receipt scanning in the operation form's Purchase contents section. Read QR codes with the camera, from a photo, or from a pasted link. Store and items load automatically, with retry available if loading fails; the operation can still be filled from QR data. Receipt links are stored separately; purchase items have editable names, quantities, prices and totals.
- Operations with purchase items are marked with a list icon.
- Operation lists show saved place names before tags.

## 2.29.1 - 2026-10-17

### Fixed

- Hiding an account balance by clicking its card now applies across account lists and analytics, including totals and chart previews. The choice stays on the current device and is not synchronized.

## 2.29.0 - 2026-10-17

### Added

- Click an account card balance to hide or show it, with the choice saved only on the current device.

## 2.28.0 - 2026-10-15

### Added

- Added an option to automatically detect location for new operations.

## 2.27.0 - 2026-10-08

### Added

- Added location selection for operations.
- Added a list of saved places.

## 2.26.1 - 2026-10-08

### Fixed

- Updated transitive esbuild and deepmerge-ts dependencies to patched versions for GHSA-67mh-4wv8-2f99 and CVE-2026-40345.
- Updated transitive source-map-js to fix GHSA-68fv-2mgg-jv7q.

## 2.26.0 - 2026-10-07

### Added

- Added an immediate, theme-aware startup screen with a loading indicator and retry help, before application scripts and local data are ready.

### Improved

- Precached the public PWA entry page so repeat launches do not wait for a slow network response.

## 2.25.2 - 2026-10-06

### Fixed

- Removed the next occurrence date from recurring operation entries.

## 2.25.1 - 2026-09-30

### Changed

- Updated compatible dependencies, including Svelte, Vite, ESLint, Vitest, Prisma 6, and dotenv.

## 2.25.0 - 2026-09-28

### Fixed

- Analytics cards no longer retain a hover outline after touch scrolling on mobile devices, while keyboard focus remains visible.

## 2.24.0 - 2026-09-28

### Added

- The total balance card on the analytics overview now shows a stacked monthly balance chart for the last 12 completed months, highlighting the three largest accounts and combining the remaining accounts into a gray “Other” area. The summary compares the total balance one year ago with its current value and shows the change.

## 2.23.0 - 2026-09-28

### Added

- The main currency modal now suggests currencies used by existing accounts for quick selection.

## 2.22.0 - 2026-09-28

### Added

- The income and expenses card on the analytics overview now shows the trend for the last 12 completed months and totals for the previous month. Smooth lines use a shared scale with localized month labels, monthly and automatically rounded amount grid lines including a visible zero baseline, value markers, and gradient area fills; amounts respect balance privacy settings.

## 2.21.0 - 2026-09-27

### Added

- The account card on the analytics overview now shows the three largest current account balances, their share of total absolute balance, and a combined “Other” row. Amounts respect global and per-account balance privacy settings.

## 2.20.0 - 2026-09-27

### Added

- The category card on the analytics overview now shows the top three expense categories for the current month, their amounts and share of total spending, and combines the remaining categories into an “Other” donut segment. Amounts respect balance privacy settings.

## 2.19.0 - 2026-09-24

### Added

- Added a collapsible summary with totals and percentages grouped by transaction comment when a category is opened in category analytics.

## 2.18.0 - 2026-09-06

### Added

- Added journal compaction: the "Compact journal" button on the import/export page replaces the whole change history on the server with a single snapshot of the current state. Sync numbers of devices stay valid, devices that are behind receive the snapshot on the next sync.
- Added `GET /api/v2/journal/compact` (journal size) and `POST /api/v2/journal/compact` endpoints.

### Changed

- Local changes waiting for upload are re-applied after incoming updates, so they are not hidden by newer data from other devices.
- Journal upload retries once after fetching updates when another device has already used the same order.

## 2.17.0 - 2026-09-06

### Added

- Added an optional "Description from bank statement" field to operations. It is shown in the additional parameters of the form, included in the search and displayed in the list while searching.
- Added a verification status to operations (`ok`, `mismatch`, `missing`) filled by the bank statement reconciliation. Problems are marked with a badge in the list and explained in the form.

### Changed

- Verification is dropped when the date, amount or account of a verified operation changes, and is not copied when an operation is copied.

## 2.16.0 - 2026-09-06

### Added

- Added `GET /api/v2/snapshot` endpoint that returns the current state of all data reduced from the journal on the server.
- Added `Authorization: Bearer <token>` support for API requests, intended for scripts and external tools.
- Added the API tokens page in settings to create and revoke tokens.
- Added repeatings to the JSON import and export.

### Changed

- Journal upload now returns `409 CONFLICT` instead of a server error when the order is already used.

## 2.15.0 - 2026-09-06

### Added

- Added daily expenses total to the date headers in the operations list.

## 2.14.0 - 2026-06-18

### Added

- Added income and expense percentages to category analytics.

## 2.13.0 - 2026-06-18

### Added

- Added the ability to hide balances for specific accounts.
- Added a balance visibility toggle to analytics pages.

## 2.12.1 - 2026-06-17

### Added

- Added a monthly income vs expenses analytics screen.
- Added privacy mode to hide amounts across accounts, analytics, and settings.
- Added a "What's new" page in app settings and changelog.

### Changed

- Redesigned the Analytics page.

## 2.11.0 - 2026-06-10

### Added

- Added account balance correction.
- Added automatic category selection when an operation has the same name as a previous operation.
- Added session token refresh to keep logged-in sessions active.

### Changed

- Show last used currencies in the another-currency modal.
- Hide raw export textbox content until the user explicitly opens it.

### Fixed

- Fixed precision error in the account balance correction modal.
- Fixed modal behavior through the UI library update.

## 2.10.3 - 2026-02-28

### Changed

- Updated Svelte, SvelteKit, Vite, ESLint, and related libraries.
- Fixed lint issues caused by dependency upgrades.

## 2.10.2 - 2025-03-07

### Added

- Operations repeating work in progress.

### Development

- Migrated from `npm` to `pnpm`.
- Updated dependencies.

## 2.9.4 - 2024-10-27

### Added

- Comment suggestions based on previous operations.
- Long press on operation to open additional options: duplicate and delete.

### Changed

- Updated dependencies.
- Fixed some issues.

## 2.9.2 - 2024-09-02

### Added

- Balance history chart on analytics page.
- Suggestions and recommended icons for new categories.
- Availability to exclude operation from analytics.
- Categories reordering.

### Changed

- Show 2 lines of categories.
- Balance history chart legend.
- Done button in transaction page.
- Fixed some bugs and issues.

## 2.8.6 - 2024-06-02

### Added

- Archived accounts.
- Group and search for currency rates.

### Changed

- Pagination for operations as a performance improvement.
- Option to hide zero-balance accounts from accounts list.
- Fixed some bugs and issues.

## 2.8.5 - 2024-05-07

### Changed

- Restore scroll position after operation editing.
- Autofill destination amount value for same-currency transfers.
- Performance optimizations for data stores.
- Fixed theme switch in settings.
- Fixed input focus in operation form.

## 2.8.4 - 2024-02-29

### Added

- Option to hide zero-balance accounts in analytics page.
- Groupings to export and import.

### Changed

- Updated dependencies.
- Removed v1 API, routes, and entities in DB schema.
- Fixed import algorithm.
- Fixed header button second click.
- Fixed account analytics table styles.
- Fixed analytics page SSR.
- Fixed input mode for number inputs.

## 2.8.3 - 2024-01-25

### Added

- Guest mode. It is designed only to try out the app; guest data is not synchronized with the server and may be lost if browser storage is cleared.
- Custom interval select to analytics page.

### Changed

- Small fixes of operations sort.
- Fixed problem of adding operation when account is not selected.

## 2.7.0 - 2023-11-20

### Added

- Time zone for each operation.
- Time zone list, favorite time zones, and current time zone.

### Changed

- Small fixes of future operations and zero money display.
- Remember last another currency.

## 2.6.2 - 2023-11-18

### Added

- Another currency option for operations.
- Calc expressions in operation comments.

### Changed

- Show error toast when failed to fetch updates.

## 2.5.2 - 2023-10-16

### Added

- Accounts analytics page showing money distribution by accounts.
- Custom groupings in accounts analytics.
- Operations preview on monthly analytics page.

### Changed

- Search by tags.
- Add day of week to operations list.
- Future operations hidden by spoiler.
- Add button "Save as json" to export page.
- Sticky save button in account list sorting.

## 2.2.0 - 2023-08-11

### Changed

- Updated account selector.
- Added accounts list sorting by drag and drop.

## 2.0.0 - 2023-06-09

### Added

- Offline mode with local DB and sync with server.
- Main analytics page.
- Import and export.
- Started client-side RSA-based encryption.
- Started other analytics pages.

### Changed

- Redesigned the data storage system to support offline mode.
- Server-side data storage became a log of entity changes.

## 1.0.0 - 2023-04-11

### Added

- Rules of import.
- Account order number for temporary sorting.
- Manual currency rates and main currency.

### Fixed

- Modals width bug.

## 0.1.1 - 2023-04-11

### Added

- Project description in README.

### Fixed

- Date time shift.
- Modals UI bug.
- Status bar color in PWA.

## 0.1.0 - 2023-01-30

### Added

- First minimum viable product version.
- Categories and accounts.
- Operations: incomings, outgoings, and transfers.
- Collaboration with shared access to other users.
- Translation for English and Russian.
- Iconify icons support.
