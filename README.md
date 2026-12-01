# Visitlens

See who visits your websites and what they do there. Works on any website: sign up, add the site, paste one line of code, done.

Each account sees only its own sites. Forgot your password? The login page sends a reset link by email.

**Version 1: visitor tracking.** Company visitor ID and SEO / health checks come next (their draft code is in `_later/`, not used yet).

## What it tracks

- Page views, also on Next.js / React sites that change pages without reloading
- Time on page (only while the tab is open and in view) and how far people scroll
- Clicks on links and buttons (by their text), form submits (never what people typed)
- Where visitors come from: other websites, `utm_source` / `utm_medium` / `utm_campaign`
- Country and city (on Vercel), device, browser, operating system
- Your own events: `window.visitlens.track('Signed up')`
- Goals: `click:Book a demo`, `page:/thank-you/`, `page:/blog/*`, `form:*`, `custom:Signed up`

Bots and crawlers are ignored. IP addresses are never stored.

## Install on a website

```html
<script defer src="https://YOUR-VISITLENS-URL/t.js" data-site="SITE_ID"></script>
```

Settings page of each site shows this line with the right ID. With Google Tag Manager: Custom HTML tag, All Pages.

Options:
- `data-storage="none"` on the script tag: nothing is saved in the visitor's browser; visitors are counted per day instead.
- `data-api="https://..."` on the script tag: send events to a different Visitlens address than the one the script was loaded from.
- `data-track="Name"` on any element: gives its clicks a clear name.

## Run it locally

1. Start MongoDB (the local one in `../mongodb-macos-aarch64--8.2.5`):
   ```
   ../mongodb-macos-aarch64--8.2.5/bin/mongod --dbpath ../mongodb-data --bind_ip 127.0.0.1
   ```
2. Copy `.env.example` to `.env.local` and fill it in.
3. `npm install`, then `npm run dev`, then open http://localhost:3200 and create an account.
   To email password reset links, fill the `SMTP_*` settings (see `.env.example`). With `npm run dev` and no SMTP
   settings, the reset link is printed in the terminal instead.
4. To test the tracker locally, add a site with the domain `localhost` and paste its code into any page you run on localhost.

## Put it live on Vercel

1. **Database:** create a free cluster on MongoDB Atlas. Database Access: add a user. Network Access: allow `0.0.0.0/0` (Vercel has no fixed IP). Copy the connection string and add `/visitlens` before the `?`.
2. **Vercel:** import the Git repo, then add the environment variables from `.env.example`:
   `MONGODB_URI`, `AUTH_SECRET` (long random text), `DEFAULT_TIMEZONE`, `RETENTION_DAYS`, `PUBLIC_URL` (your live URL),
   and the `SMTP_*` / `MAIL_FROM` values so password reset emails can be sent.
3. Deploy. Open the Vercel URL, sign up, add your site, and paste the code into it.

Data older than `RETENTION_DAYS` (default 400) is deleted automatically, which keeps the free Atlas plan (512 MB) from filling up.

## Files

| Path | What it does |
|---|---|
| `public/t.js` | The tracking script websites load |
| `src/app/api/collect/route.js` | Receives events from websites and saves them |
| `src/lib/stats.js` | All dashboard numbers (MongoDB queries) |
| `src/lib/visitor.js` | Browser / device detection, bot filter, IP helpers |
| `src/lib/sites.js` | Add / edit / delete sites |
| `src/app/(dash)/` | Dashboard pages (sites list, visitors, settings) |
| `src/app/(auth)/` | Log in, sign up, forgot and reset password pages |
| `src/lib/auth.js` | Password hashing and login sessions |
| `src/lib/users.js` | Create and find accounts |
| `src/lib/mail.js` | Sends emails (password reset) |
| `src/middleware.js` | Sends logged-out visitors to the login page |
