# NAQSH — Full-Stack E-commerce Platform

Full-stack Next.js (App Router) + TypeScript + Drizzle ORM + Neon PostgreSQL e-commerce website and admin dashboard for **NAQSH**, preserving the exact original storefront UI and luxury brand design.

## Tech Stack

- **Framework:** Next.js 15 (App Router) + TypeScript
- **Database:** Neon Serverless PostgreSQL (free tier on Vercel Marketplace)
- **ORM & Migrations:** Drizzle ORM + Drizzle Kit (`drizzle/0000_init_naqsh_schema.sql`)
- **Validation:** Zod (server-side validation on all API routes)
- **Auth:** HTTP-only signed JWT cookie (`jose` + `bcryptjs`)
- **Image Storage:** External image upload API integration (`src/lib/upload.ts`)
- **Notifications:** Optional Telegram order push alerts (`src/lib/telegram.ts`) + WhatsApp fallback

## Project Structure

```text
├── drizzle/                  # Generated SQL migrations
├── legacy/                   # Original static HTML/PHP/Netlify backup
├── public/images/products/   # Extracted initial seed product images
├── src/
│   ├── app/
│   │   ├── (store)/          # /, /shop, /category/[slug], /product/[slug], /checkout, /track-order
│   │   ├── admin/            # /admin/login + 9 admin modules
│   │   └── api/              # Public & protected REST route handlers
│   ├── components/
│   │   ├── store/            # Preserved NAQSH storefront UI components
│   │   └── admin/            # Reusable admin dashboard components
│   ├── db/                   # schema.ts, index.ts (Neon pool), seed.ts
│   ├── lib/                  # auth, validators, format, upload, telegram, types
│   └── services/             # Business logic & transactional DB queries
```

## Setup & Local Development

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env.local` and fill in your values:
   ```env
   DATABASE_URL=postgresql://user:password@ep-xxx-pooler.region.aws.neon.tech/neondb?sslmode=require
   AUTH_SECRET=your-long-random-secret
   ADMIN_SEED_EMAIL=admin@naqshbd.com
   ADMIN_SEED_PASSWORD=StrongPassword123!
   ADMIN_SEED_NAME=NAQSH Admin
   IMAGE_UPLOAD_API_URL=
   IMAGE_UPLOAD_API_KEY=
   TELEGRAM_BOT_TOKEN=
   TELEGRAM_CHAT_ID=
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   NEXT_PUBLIC_WHATSAPP_NUMBER=8801883503599
   ```

3. **Push database schema (or run migrations) & seed**
   ```bash
   npm run db:push
   npm run db:seed
   ```
   *(Or apply the generated SQL migration with `npm run db:migrate`.)*

4. **Run dev server**
   ```bash
   npm run dev
   ```
   - Storefront: `http://localhost:3000`
   - Admin Panel: `http://localhost:3000/admin`

## External Image Upload Server Integration

Permanent uploads are **never** stored on Vercel's local filesystem. `src/lib/upload.ts` sends multipart `FormData` to `IMAGE_UPLOAD_API_URL` with an optional `Authorization: Bearer ${IMAGE_UPLOAD_API_KEY}` header (and configurable `IMAGE_UPLOAD_FIELD_NAME`, defaulting to `image`). Once your upload server API documentation is available, adjust the request/response mapping in `src/lib/upload.ts` if needed.

## Deploying to Vercel (Free Tier)

1. Push this repository to GitHub.
2. Import the repository into [Vercel](https://vercel.com).
3. In Vercel → **Storage** → add **Neon Postgres** (free tier). This sets `DATABASE_URL` automatically.
4. In Vercel → **Settings → Environment Variables**, add:
   - `AUTH_SECRET` (generate with `openssl rand -base64 32`)
   - `ADMIN_SEED_EMAIL`, `ADMIN_SEED_PASSWORD`, `ADMIN_SEED_NAME`
   - `IMAGE_UPLOAD_API_URL`, `IMAGE_UPLOAD_API_KEY` (when ready)
   - `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` (optional)
   - `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_WHATSAPP_NUMBER`
5. Deploy. After the first deploy, run migrations and seed once from your terminal using the Neon `DATABASE_URL`:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
   Then change your admin password inside **Admin → Settings**.

## Verification Commands

```bash
npm run typecheck
npm run build
```
