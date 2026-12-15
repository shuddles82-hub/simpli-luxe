# Simpli Luxe DM bot

When someone comments a keyword on an @simpli_staci post, this sends them one Instagram DM with the link. It replaces Manychat for the Dec 14-15 gift guide.

| Keyword | Matches | Sends |
| --- | --- | --- |
| WINTERLIST | anywhere in the comment, spaces ignored ("winter list please") | the Winter List page, simpliluxe.kit.com/winterlist |
| GUIDE | the whole comment is "guide" or "gift guide" | your ShopMy gift guide |
| APP | the whole comment is "app" | simpliluxe.com |

Rules built in: one reply per comment, one DM per person per keyword per day (Eastern time), never your own comments, and nothing older than 7 days (Instagram's limit for a reply). The messages live in `lib/keywords.js`.

## How it runs

- `/api/webhook`: Instagram tells the bot about each new comment within seconds.
- `/api/poll`: backup. cron-job.org calls it every minute; it reads comments on your 3 most recent posts from the last 7 days and catches anything the webhook missed.
- `/api/log?key=YOUR_CRON_SECRET`: the activity page. Shows the mode (dry run or live), the last poll, and every keyword comment with what happened.
- `/api/refresh`: Vercel calls it daily and renews the Instagram token once a week, so it never hits the 60-day expiry.
- `/privacy`: the privacy policy Meta asks for before the app can go live.
- Storage: Upstash for Redis, free, added from Vercel's Storage tab.

## Setup

### 1. Instagram (10 min)
1. Instagram app: Settings and activity, Messages and story replies, Message controls, Connected tools: turn on Allow access to messages.
2. developers.facebook.com/apps: Create App, name it "Simpli Luxe DM", use case "Manage messaging & content on Instagram", connect the Simpli Staci business portfolio.
3. Newer apps use **API setup with Unified login** (Meta no longer offers "Instagram login" for new apps). Dashboard, Customize the Manage messaging & content on Instagram use case, API setup with Unified login, then follow its steps: create the configuration with your Instagram account and the Facebook Page it's linked to, and generate the access token. Save it as `IG_ACCESS_TOKEN`.
4. App settings, Basic, App secret, Show. Save it as `IG_APP_SECRET`. Keep both in your password manager. Never paste them into a chat.

The bot reads the token and picks the right Meta address by itself: tokens that start with "EAA" (Unified or Facebook login) go through your Facebook Page, tokens that start with "IG" (Instagram login) go straight to Instagram. The log page shows which one it's using.

### 2. Vercel (20 min)
1. Merge the branch with this folder into `main` first (the `dm-bot` folder has to be on `main`).
2. Vercel, Add New, Project, import the `simpli-luxe` repo. Set **Root Directory** to `dm-bot` and Framework to **Other**. This is a second project; the Simpli Luxe App project is not touched.
3. Environment variables:
   - `IG_ACCESS_TOKEN`: the token from step 1.3
   - `IG_APP_SECRET`: the Instagram app secret from step 1.3
   - `WEBHOOK_VERIFY_TOKEN`: any long random word you make up
   - `CRON_SECRET`: another long random word you make up
   - `DRY_RUN`: `true`
   - Optional, `GUIDE_SHOPMY_LINK`: only if you want GUIDE to open a specific ShopMy gift guide collection instead of your saved ShopMy link.
   - Optional, `GUIDE_AMAZON_LINK`: leave it unset. Amazon stays out of DMs unless you add your storefront link here after confirming Amazon's Associates rules allow it.
4. Deploy. Then Storage, Create, Upstash for Redis (free), connect it to this project, and Redeploy.
5. Open `https://YOUR-PROJECT.vercel.app/api/log?key=YOUR_CRON_SECRET`. You should see the status table, with no "Problem" row.
6. cron-job.org: new job, URL `https://YOUR-PROJECT.vercel.app/api/poll?key=YOUR_CRON_SECRET`, every 1 minute.

### 3. Meta webhook (10 min)
1. In your Meta app, API setup with Instagram login, Configure webhooks: callback URL `https://YOUR-PROJECT.vercel.app/api/webhook`, verify token = your `WEBHOOK_VERIFY_TOKEN`. Verify and save.
2. Subscribe to the `comments` field (and `messages` if offered; the bot ignores it).
3. Privacy policy URL: `https://YOUR-PROJECT.vercel.app/privacy`. Then publish the app (switch it to Live).

### 4. Test, then switch on (15 min)
1. From a second Instagram account, comment WINTERLIST on a recent post. Within a minute the log shows **would send** with the exact message.
2. Disconnect Manychat from @simpli_staci, only now that the dry run works.
3. In Vercel, set `DRY_RUN` to `false` and Redeploy. Comment GUIDE from the second account and check the DM arrives and the link opens.
4. Watch the first real comments on the gift guide post and check the log says **sent**.

## If something stalls

Open the log first. Common causes:
- **Nothing appears at all**: the webhook isn't verified or the app isn't Live. The 1-minute poll still catches comments, so check the "Last poll" row for an error.
- **"not the thread owner" or permission errors**: Manychat is still connected. Disconnect it.
- **Instagram 190 or "invalid token"**: the token was pasted with a space or has expired. Generate a new one, update `IG_ACCESS_TOKEN`, redeploy.
- **GUIDE comments are skipped**: `GUIDE_SHOPMY_LINK` is set to `off`. Remove it or put a link in, then redeploy.

## Tests

`npm install`, then `npm test`. The tests cover matching, dry run, the daily limit, retries and webhook signatures, without touching Instagram.
