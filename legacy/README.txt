NAQSH website: setup guide
==========================

WHAT IS IN THIS FOLDER
  index.html                       the whole shop (home, product pages, checkout)
  netlify/functions/order.mjs      order notification (for Netlify hosting)
  netlify.toml, _headers           Netlify settings and security headers
  api/order.php, api/config.sample.php, .htaccess
                                   same notification for cPanel / PHP hosting
  robots.txt, sitemap.xml          for Google (replace YOURDOMAIN.com, see step 5)

HOW ORDER NOTIFICATIONS WORK
  Customer places an order -> the site sends it to /api/order -> your Telegram gets a
  message with the items, address, total and the bKash / Nagad / Rocket TrxID.
  Install Telegram on your phone and you get a push notification for every order.
  If the server cannot be reached, the customer sees a "Send order on WhatsApp"
  button instead, so no order is lost.

STEP 1. MAKE YOUR TELEGRAM BOT (5 minutes, free)
  1. In Telegram, open @BotFather, send /newbot, choose a name. Copy the TOKEN it gives you.
  2. Open your new bot and press Start (send it any message).
  3. Open this link in a browser, with your token in place of <TOKEN>:
       https://api.telegram.org/bot<TOKEN>/getUpdates
     Find  "chat":{"id":123456789  . That number is your CHAT ID.
  4. To notify two people, make a Telegram group, add the bot, send a message in the
     group and read the (negative) chat id the same way. Several ids can be separated by commas.

STEP 2A. HOSTING ON NETLIFY (free, easiest)
  1. Create an account at netlify.com and log in.
  2. Add new project -> Deploy manually -> drag this whole NAQSH-website folder in.
  3. Project configuration -> Environment variables -> add
        TELEGRAM_BOT_TOKEN = your token
        TELEGRAM_CHAT_ID   = your chat id
     (optional) ALLOWED_ORIGIN = https://yourdomain.com
  4. Deploy again (drag the folder again) so the variables are picked up.
  5. Check Project -> Functions: you should see "order". If it is missing, deploy with
     Git or the Netlify CLI instead of drag and drop.

STEP 2B. HOSTING ON cPANEL / PHP HOSTING
  1. Upload everything in this folder into public_html (keep the api folder and .htaccess).
  2. In api/, copy config.sample.php to config.php and fill in the token and chat id
     (optionally notify_email too).

STEP 3. TEST THE NOTIFICATION
  Place a Cash on Delivery order on your live site. A Telegram message should arrive in a few seconds.
  If the customer page shows "Send order on WhatsApp", the server could not reach Telegram:
  re-check the token, chat id, and that you pressed Start on the bot.

STEP 4. BUY A DOMAIN AND CONNECT IT
  1. Buy a domain from any registrar (Namecheap, GoDaddy, Hostinger, Cloudflare, or a
     Bangladeshi registrar).
  2. Netlify: Domain management -> Add a domain -> follow the DNS instructions it shows.
     cPanel: point the domain's nameservers to your hosting company.
  3. HTTPS is switched on automatically after DNS works (can take a few hours).

STEP 5. BEFORE YOU GO LIVE (edit index.html and these files in a text editor)
  [ ] CONFIG.pay      your real bKash / Nagad / Rocket / Upay numbers (currently your contact number)
  [ ] CONFIG.fee      delivery charge inside / outside Dhaka (BDT)
  [ ] CONFIG.whatsapp number for the WhatsApp fallback
  [ ] CUT and HD      your own transparent PNGs and original high-resolution photos
  [ ] robots.txt and sitemap.xml   replace YOURDOMAIN.com with your real domain

GOOD TO KNOW
  - MFS payments are manual: you match each TrxID in your bKash / Nagad / Rocket app, then confirm the order.
  - Order history is your Telegram chat. There is no database or admin dashboard.
  - The #admin panel only changes the browser it is used in. To add products for everyone,
    edit the BASE product list in index.html.
  - Product pages use #links, so Google sees the shop as one page.
