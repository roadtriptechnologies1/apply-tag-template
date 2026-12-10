# Docs 
- https://developers.google.com/tag-platform/tag-manager/templates/gallery

# How it works

## The tag (`template.tpl`)
- Each tag fires one event. `type` is one of `job_detail_view`, `apply_start`, `apply_complete`, `search`, `job_alert`, `other` or `custom`.
- Every event is one GET to `https://events.explorerdash.com/?<query>`. Explorer's `ApplyCandidateController` receives it and answers `204`.
- The query holds:
  - **Client and template:** `roadtripClientUuid`, `templateVersion`
  - **Event:** `roadtripUniqueId` (random per event), `sessionId`, `clientApplicationTimestamp`
  - **Job:** `atsJobId`, `atsJobTitle`, `atsApplicationId`, and the job variables (`job_location`, `job_department`, and so on)
  - **Campaign:** the UTMs, plus click ids from ad cookies: `_fbc`, `li_fat_id`, `_gcl_aw`, `_uetmsclkid`, `_rdt_cid`, `__BillyPix_uid`
  - **Page:** `currentUrl`, `pageTitle`, `referrer`
  - **Consent:** the Google Consent Mode state and the detected CMP. These are recorded only; they never block sending.
  - Optional: `rxMatch`, `searchTerm` (search events), and `eventName`/`eventValue` (custom events)
- Cookies, both first-party, `SameSite=Lax`, secure:
  - `rx_session`: the session id. Each event renews it for 30 minutes.
  - `rx_params`: the UTMs, `jm_id` and `rdt_cid`. Kept 90 days by default (the "URL params storage duration" field).
- UTMs come from the current URL first, then the referrer's URL, then `rx_params`. A new `utm_source` clears all stored UTMs, so values from two campaign touches never mix. A `gclid` sets `google` / `cpc`.

## Sending: keepalive or pixel
- An image pixel can be cancelled when the page navigates straight after the event, for example an apply complete followed by a redirect.
- So the tag first calls `window._rxSend` from `rx-linker.js`. It sends the same GET with `fetch` `keepalive`, which survives navigation.
- `_rxSend` only accepts URLs on `https://events.explorerdash.com/`.
- If `_rxSend` isn't there yet, the tag falls back to `sendPixel`. The script loads async, so this is usual for the first event on a page.
- `transport=keepalive` or `transport=pixel` on each event records which path was used.

## Cross-domain linker (`rx-linker.js`)
- After sending, the tag sets `window._rxConfig` to the linked domains plus the base64url JSON `{"s": sessionId, "p": storedParams}`. Then it injects `https://cdn.explorerdash.com/rx-linker.js` (id `rxLinkerScript`, loaded once).
- The linked domains come from the "Linked Domains" field. `auto` means the current host.
- The script listens to clicks on the whole page. For a link to a linked domain or one of its subdomains, when that isn't the current host and the link has no `_rx_linker` yet, it adds `_rx_linker=<payload>`. If the URL would be longer than 2000 characters, it leaves the link unchanged.
- On the receiving domain, the tag reads `_rx_linker` from the raw query (under 4000 characters), decodes it and checks that it's a JSON object. It then takes over the session id (`s`) and the stored UTMs (`p`).
- The linker has no expiry: a shared link carries the original session and UTMs.
- `rx-linker.js` is served from our CDN, not from GTM, so a change to it reaches every client without a template update. Changing the CDN URL or what `_rxSend` accepts does need a template update.

## Releasing
- Add a version to `metadata.yaml` (newest first) with the commit's sha. The gallery picks it up from there.
- Raise `TEMPLATE_VERSION` when the payload changes, and port the change to `piwik.js`.
- The tests in `template.tpl` (`___TESTS___`) run in the GTM template editor.

# Piwik PRO
Piwik PRO has no template gallery, so clients on Piwik PRO run Roadtrip Explorer as custom code tags. `piwik.js` is the shared part of those tags: a port of `template.tpl` to plain browser JavaScript. Each tag is its own `CONFIG` block followed by this file.

- When `template.tpl` changes what it sends, make the same change in `piwik.js` and raise `PORT_VERSION` to the new `TEMPLATE_VERSION`.
- "Update Piwik template" in Explorer reads `piwik.js` from `main` and replaces everything from `RX-PORT-BODY` onwards in each tag, so merging to `main` releases it.
- One intended difference from `template.tpl`: when a tag has no `rxMatch`, Apply Start and Apply Complete send the session id and job id joined by a dash, so a site needs no extra setup in its tags.
- Piwik PRO reads the code with simple patterns before it runs: no quote characters inside comments, no double curly braces, and no closing script tag except on the last line.
