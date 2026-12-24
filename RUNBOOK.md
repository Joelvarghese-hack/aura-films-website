# Aura Films: Site Safety & Recovery Runbook

Everything you need at 2 AM when something looks broken. Read it top to bottom once
now so it is familiar later.

Live site: https://itsaurafilms.com (hosted on Cloudflare Pages, project `aurafilms`)
Source code: https://github.com/Joelvarghese-hack/aura-films-website (keep it **private**)

---

## 1. The logins that control everything

Whoever holds these controls the site. Keep them in a password manager (Bitwarden is
free) and switch on two-step login for every one:

1. **Cloudflare**: hosting, the domain's DNS, and one-click rollback.
2. **GitHub**: the source code and all its history.
3. **Domain registrar**: the company `itsaurafilms.com` was bought from.
4. **`itsaurafilms@gmail.com`**: receives the enquiries and can reset the logins above.
5. **Web3Forms**: delivers the website's forms to that inbox.

---

## 2. What is public and what is private

| Folder | On the website? | What it is |
|--------|:---:|------------|
| `public/` | **yes, all of it** | The whole website: pages, photos, styles, scripts |
| `redesign/` | no | The generator (`gen.mjs`) and the source styles and script |
| `photos-not-on-site/` | no | Photos the site stopped using, including ones without a watermark |
| everything else | no | Documents, posters, notes, tools |

Cloudflare publishes `public/` and nothing else (set in `wrangler.toml`).
**Never put a private file in `public/`: anything in there can be opened by anyone.**

---

## 3. Make a backup you control (monthly, and before big changes)

```
node backup.mjs
```

This writes two files into `backups/` (never uploaded):

- **`aura-films-site-<date>.zip`**: every current file. Drag this into Google Drive or
  onto a USB drive. This is the one that matters.
- **`aura-films-full-<date>.bundle`**: the whole project with its full history.

> A client's photos are irreplaceable. Keep the full-resolution masters in Drive or on an
> external drive as well as whatever is on the website.

---

## 4. If something breaks

### A. A change made the live site look wrong or broke it
**Cloudflare rollback (no code, about a minute).**
1. dash.cloudflare.com → Workers & Pages → `aurafilms` → **Deployments**.
2. Find the last deployment from before the problem.
3. Open its **⋯** menu → **Rollback to this deployment**.

### B. Enquiries stopped arriving
1. Look in **Spam** in `itsaurafilms@gmail.com` first.
2. Send yourself a test from the website.
3. Still nothing? Log in to web3forms.com and check the form. The footer always shows the
   email and phone, so clients can still reach you.

### C. A key or password leaked
1. **Delete or replace it in the service it belongs to first.** That is what stops the damage.
2. Then remove it from the file. Removing it from the file alone does nothing: old versions
   stay in the history.

### D. The whole project is gone (laptop died, account lost)
```
git clone "backups/aura-films-full-<date>.bundle" aura-films-restored
# or unzip aura-films-site-<date>.zip
```
Put it in a new private GitHub repository, then connect that repository in Cloudflare Pages.

### E. Go back to one specific past version
Every commit is a restore point. Launch snapshot: tag `v1.0-launch`.

---

## 5. Early warning (5 minutes, once)

- **Uptime alarm:** uptimerobot.com (free), add `https://itsaurafilms.com`, alert if down
  for 5 minutes.
- **Failed updates:** Cloudflare → Notifications → add "Pages: Project updates".

---

## 6. How the site is built

The pages in `public/` are **generated**: do not edit the `.html` or `_headers` by hand.
Change the source and rebuild:
```
npm install          # first time only
npm run build        # rebuilds every page and the security headers
npm run preview      # look at it on http://localhost:3000 (this computer only)
```
`main` is the live site: whatever is pushed there goes live within a minute or two.
Any other branch gets its own test address, so look there first.

The security headers list a fingerprint of every small script inside the pages. If someone
edits a page by hand, the fingerprint no longer matches and the browser refuses that script.
Rebuilding fixes it.
