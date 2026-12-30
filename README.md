# Vetri Signature Salon — Website & Booking Platform

A responsive, editorial-grade website for **Vetri Signature Salon** (Unisex: Men, Women, Kids, Bridal, Skin, Hair & Spa) built with **Next.js (App Router), TypeScript, and Tailwind CSS**.

---

## Key Features

- **Editorial Luxury Design**: Warm ivory (`#F5EFE6`), deep ink (`#161412`), brushed gold (`#A6834B`), `Cormorant Garamond` display serif + `DM Sans` + `IBM Plex Mono`, custom `"V"` monogram SVG, paper grain texture, arched portrait frames, and an interactive Before/After comparison slider.
- **Single Config File (`src/config/salon.ts`)**: Edit salon phone number, WhatsApp number, address, Google Maps embed, opening hours, service menu (`₹` & duration), team portraits, and gallery images in one file.
- **4-Step Booking Wizard (`#book`)**:
  1. **Service**: Multi-select across Men, Women, Kids, Bridal, Skin, Hair, and Spa with live `₹` total and duration.
  2. **Date & Time**: Calendar picker (past dates disabled), automatic day-of-week display, live slot availability from `/api/availability`, disabling already-booked and admin-blocked slots.
  3. **Your Details**: Validated `+91` Indian mobile number, name, optional email, guest category, preferred stylist, and notes.
  4. **Review & Confirm**: Summary card, atomic double-booking prevention, Booking ID (`#VSS1023`), Google Calendar + `.ics` calendar export, and WhatsApp dispatch.
- **WhatsApp Integration (Phase 1 & Phase 2)**:
  - **Phase 1 (Zero Setup)**: Pre-filled `wa.me` click-to-chat button with the exact booking card format.
  - **Phase 2 (Automatic)**: Server-side support for **Meta WhatsApp Business Cloud API** and **Twilio WhatsApp API** to notify both the salon owner and the customer automatically.
- **Password-Protected Admin Dashboard (`/admin`)**:
  - Secure `HttpOnly` HMAC-signed cookie session.
  - Filter by **Today / Tomorrow / This Week / Custom Date / All**, search by name/phone/`#VSS` ID, and filter by status.
  - Inline status controls (`Pending`, `Confirmed`, `Completed`, `Cancelled`).
  - One-tap **Call** (`tel:`) and **WhatsApp** (`wa.me`) per booking.
  - Block specific dates (holidays) or individual time slots (breaks).
  - Export bookings to **CSV**.

---

## 1. Local Development Setup

```bash
npm install
cp .env.local.example .env.local
npm run dev
```

Open:
- Public site: [http://localhost:3000](http://localhost:3000)
- Owner dashboard: [http://localhost:3000/admin](http://localhost:3000/admin)

> **Default dev admin password:** If `ADMIN_PASSWORD` is left blank in `.env.local` while running locally (`NODE_ENV !== "production"`), `/admin` accepts `vetri-admin-2026`. Always set a strong `ADMIN_PASSWORD` before deploying to production.

---

## 2. Customising Salon Info & Photos (`src/config/salon.ts`)

Open `src/config/salon.ts` to update:
- `contact.phoneE164`, `contact.phoneDisplay`, `contact.whatsappDigits` (use `91XXXXXXXXXX` without `+` or spaces for `wa.me`).
- `contact.addressLine1`, `contact.addressLine2`, `contact.googleMapsEmbedUrl`, `contact.instagramUrl`, `contact.googleReviewsUrl`.
- `images.customLogoUrl` (optional custom logo in `public/images/`) and replacement photography in `public/images/`:
  - `hero-interior.jpg`
  - `about-craft.jpg`
  - `gallery-interior-spa.jpg`
  - `gallery-bridal.jpg`
  - `gallery-grooming.jpg`
  - `transform-before.jpg` & `transform-after.jpg`
  - `stylist-1.jpg`, `stylist-2.jpg`, `stylist-3.jpg`

---

## 3. Database Setup (Supabase for Production)

Without Supabase environment variables, the app persists bookings and blocked slots in `.data/vetri-db.json` (great for local development and testing). For persistent cloud storage on Vercel or Netlify, use **Supabase**:

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in your Supabase project and run the contents of `supabase/schema.sql`.
   - This creates `bookings` and `blocked_slots` tables plus a partial unique index `bookings_unique_active_slot` that enforces atomic double-booking prevention at the PostgreSQL layer.
3. Add these environment variables in `.env.local` (and in Vercel/Netlify):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   ```

---

## 4. Connecting Automatic WhatsApp (Phase 2)

Phase 1 (`wa.me` click-to-chat) works automatically with zero API keys. To enable **Phase 2 automatic messaging** (server sends WhatsApp alerts to the owner and confirmation to the customer as soon as they press Confirm):

### Option A: Meta WhatsApp Business Cloud API
1. Create a Meta Developer app and add the **WhatsApp** product at [developers.facebook.com](https://developers.facebook.com).
2. Copy your **Phone Number ID** and **Permanent System User Access Token**.
3. Set in your environment variables:
   ```env
   WHATSAPP_PROVIDER=meta
   OWNER_WHATSAPP_NUMBER=91XXXXXXXXXX
   WHATSAPP_CLOUD_ACCESS_TOKEN=EAAG...
   WHATSAPP_CLOUD_PHONE_NUMBER_ID=123456789012345
   WHATSAPP_CLOUD_API_VERSION=v21.0
   # Optional: approved template name for business-initiated owner messages
   WHATSAPP_CLOUD_OWNER_TEMPLATE=
   ```
   > Note: Meta requires a pre-approved message template when initiating conversations outside a 24-hour customer service window. If `WHATSAPP_CLOUD_OWNER_TEMPLATE` is left blank, `src/lib/whatsapp.ts` sends a standard text message (which works inside active 24-hour windows or with Meta test numbers).

### Option B: Twilio WhatsApp API
1. Enable the WhatsApp Sandbox or an approved Twilio WhatsApp sender in your Twilio Console.
2. Set in your environment variables:
   ```env
   WHATSAPP_PROVIDER=twilio
   OWNER_WHATSAPP_NUMBER=91XXXXXXXXXX
   TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   TWILIO_AUTH_TOKEN=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
   ```

If an API call fails or credentials are incomplete, `/api/bookings` never rejects the customer's reservation—it safely saves the booking and presents the Phase 1 `wa.me` button on the confirmation screen.

---

## 5. Deployment (Vercel / Netlify)

### Deploy to Vercel
1. Push the repository to GitHub / GitLab.
2. Import the project in [vercel.com](https://vercel.com).
3. Add all environment variables (`ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and optional `WHATSAPP_*` variables).
4. Click **Deploy**.

### Deploy to Netlify
1. Connect your repository in [app.netlify.com](https://app.netlify.com).
2. Netlify auto-detects Next.js (`npm run build`).
3. Configure the same environment variables under **Site configuration → Environment variables**.
4. Deploy.
