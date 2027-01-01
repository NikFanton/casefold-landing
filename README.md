# CaseFold: landing & waitlist

Static, mobile-first landing pages for CaseFold: `/` for people managing their own records, `/c/` for caregivers, a draft waitlist policy at `/privacy/`, and the policy of the app at `/privacy/app/` (its address is used in the app and in App Store Connect, keep it working). Both audiences support `?h=b`. Google Apps Script writes submissions to a private Sheet; the site never accepts medical records.


## Local checks

Use Node 22+ and Python 3; no app dependencies to install.

```sh
node --test tests/*.test.cjs
python3 -m http.server 8080 --directory docs
```

Open http://localhost:8080/ and http://localhost:8080/c/?h=b. By default the production endpoint and analytics are unset. No data is sent from an unconfigured copy.

## How the landing pages are built

`/` and `/c/` share one structure, `assets/css/fold.css` and two scripts. The policy pages still use `assets/css/site.css`.

- `assets/js/paper.js` draws covers, folds and sheets. Colors and folds are copied from the app's design prototype (`Covers.swift`, `Samples.swift`), so change them there first.
- `assets/js/scenes.js` moves them. Scrolling is never taken over: each scene is a function of how far the page has gone. While the page scrolls, scenes only move finished layers (`transform`, `opacity`): no animated `clip-path`, sizes, blurred shadows or reading of the layout, and one sticky stage per scene. Anything else drops frames in Safari on a phone. With "reduce motion" every scene stands still in its final state.
- Everything on the sheets and in the screenshots is made up. The screenshots come from a debug build with English samples.
- The form asks only for an email. The `beta` column in the Sheet stays for earlier sign-ups and is written as `false`. `waitlist.js` finds the forms by `data-waitlist`.

## Set up Apps Script and Sheets

1. Create a private Google Sheet named **CaseFold - Waitlist**. Leave it private; do not add the spreadsheet ID to the public repo. The script creates the `signups` tab and header on demand.
2. [Enable the Apps Script API](https://script.google.com/home/usersettings) for your account. From the repo root:

   ```sh
   npm i -g @google/clasp
   clasp login
   clasp create-script --type standalone --title "CaseFold Waitlist" --rootDir apps-script
   clasp push
   clasp open-script
   ```

   `.clasp.json` identifies your Apps Script project and stays local.
3. In Apps Script → **Project Settings → Script Properties**, add `SHEET_ID` with the spreadsheet ID. Deploy → **New deployment → Web app**. Choose **Execute as Me**, **Who has access: Anyone**, and grant Sheets access. Use `/exec`, not `/dev`.
4. Open the `/exec` URL while signed out: you should see `{"ok":true,"service":"casefold-waitlist"}`. Set `ENDPOINT_URL` in `docs/assets/js/config.js` to this public web app URL.

Keep the same URL on subsequent releases (see [clasp documentation](https://github.com/google/clasp)):

```sh
clasp push
clasp create-deployment --deploymentId DEPLOYMENT_ID --description "Update waitlist"
```

## GitHub Pages and domain

- Repo: `NikFanton/casefold-landing` (public). In **Settings → Pages**, select **Deploy from a branch → main → /docs**.
- GoDaddy DNS: **CNAME** host `casefold`, target `nikfanton.github.io`. The matching CNAME is in `docs/`. In Pages, confirm the custom domain `casefold.productive-lab.com` and enable **Enforce HTTPS** when the certificate is ready.
- Before sending any marketing traffic, add the approved privacy contact in `config.js`, review the privacy text and product claims, and run the phone checks below.

## Analytics and privacy

Cloudflare Web Analytics is optional and loads after visitor opt-in when `CF_BEACON_TOKEN` is configured. Leave it off while testing the waitlist. The beacon token and any TikTok pixel ID are browser-visible identifiers, not secrets.

Do not install a TikTok pixel on the CaseFold signup pages. Naming the URLs neutrally alone does not prevent automated collection of page context and campaign data. See [TikTok's prohibited-data guidance](https://ads.tiktok.com/resources/help/article/how-to-resolve-notifications-of-potentially-prohibited-data-sharing-on-tiktok). The client includes a disabled opt-in hook for a separately reviewed neutral conversion page. That page and pixel are not deployed by this repo. If approved, use a dedicated HTTPS conversion URL without query strings or fragments; the hook sends no form fields and requests no referrer, and runs only on a new, confirmed signup. Review what the conversion page itself transmits (including its URL and automatic settings) before populating `TIKTOK_CONVERSION_URL` and `TIKTOK_PIXEL_ID`. Until then, use the attribution saved in Sheets. No Meta pixel, emails or remarketing are configured.

The endpoint uses URL-encoded POST data and reads the response after Google's redirect. It does not use `no-cors` or treat a redirect as success. The server serializes writes, normalizes addresses, blocks duplicates, ignores the honeypot, and escapes potential spreadsheet formulas. Only the referring origin is stored, not its path or query. The script sends no emails. The honeypot is lightweight protection, not a rate limit.

## Live acceptance on iPhone

1. Open `/` and `/c/` over HTTPS and check for horizontal scrolling. Open `/c/?h=b&utm_source=tiktok&utm_content=H2-B`.
2. Submit a test address and verify the actual row, timestamps, audience and attribution in the private Sheet. Repeat the email; confirm the duplicate message and no extra row.
3. Check a honeypot submission does not add a row. With a disconnected network or bad endpoint, confirm the UI shows a retryable error, never success.
4. If TikTok is enabled, verify one `CompleteRegistration` only for an actual new registration and no event for the duplicate, errors, or honeypot.
5. Remove test rows before collecting real addresses.
