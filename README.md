# Omniseller

Omniseller is a Nigerian online marketplace. Customers shop in naira, pay with Paystack or a marked test payment, and collect orders at a pickup point. Vendors add products. An admin approves products and manages the shop.

## Tech

- Next.js (web pages and server API routes in one app)
- SQLite with `better-sqlite3` (one database file on disk)
- Node 22

The backend and the storefront run in one Node process. The API lives in `app/api/`. The SQLite database and uploaded photos live in the `data/` folder.

## Run on your computer

```bash
npm install
cp .env.example .env.local
# edit .env.local: set ADMIN_EMAIL and a strong ADMIN_PASSWORD
npm run build
npm start
```

Open http://localhost:3000.

## Environment variables

| Name | What it does |
| --- | --- |
| `NEXT_PUBLIC_APP_URL` | Public address of the app, for example `https://www.omniseller.store`. Paystack sends payments back to this address, and password reset links use it. |
| `NEXT_PUBLIC_SITE_URL` | Optional. Public address used in share previews. Default `https://www.omniseller.store`. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | First admin account. It is created on first start only. Use 8+ characters. |
| `ADMIN_EMAILS` | Optional comma-separated list of more admin emails. `omniseller.admin@gmail.com` and `osimvictorific@gmail.com` are always admin: an account with one of these emails becomes admin on sign-up, and an existing account with one of these emails is promoted on server start. |
| `OMNISELLER_ADMIN_PASSWORD` | Optional. Overrides the password for `omniseller.admin@gmail.com`. The account and password are set on server start, and the password is reset on every restart. The default password is built in, so this account always works without any setup. |
| `OSIM_ADMIN_PASSWORD` | Sets the password for `osimvictorific@gmail.com` (8+ characters). The account is created or updated on server start, and the password is reset to this value on every restart. |
| `DATA_DIR` | Folder for the SQLite database and uploads. Default `./data`. On Railway with an attached volume it is set automatically to the volume path. |
| `DATABASE_PATH` | Exact SQLite file path. Optional; overrides the file name inside `DATA_DIR`. |
| `PAYSTACK_SECRET_KEY`, `PAYSTACK_PUBLIC_KEY` | Paystack keys. Leave empty to use marked test payments. |
| `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` | Brevo email API key and one verified sender email. With these set, password reset emails go to any user, with no domain needed. Brevo is used first when both Brevo and Resend are set. |
| `RESEND_API_KEY` | Key from resend.com. Used when Brevo is not set. Without a verified domain, Resend only sends to your own Resend account email. Without either service, the reset page shows the support email instead. |
| `EMAIL_FROM` | Resend sender for reset emails. The name is always "Omniseller". Default is `Omniseller <no-reply@omniseller.store>`. Set it to use another address on the verified domain, for example `Omniseller <support@omniseller.store>`. |
| `PORT` | Server port. Railway sets this for you. Local default is 3000. |

## Put the code on GitHub

```bash
git add .
git commit -m "Omniseller app"
git branch -M main
git remote add origin https://github.com/YOUR-NAME/omniseller.git
git push -u origin main
```

Replace `YOUR-NAME/omniseller` with your repository. The `.env.local` file and the `data/` folder stay out of GitHub. Do not commit secrets.

## Deploy on Railway

1. Push the code to GitHub first.
2. In Railway: **New Project → Deploy from GitHub repo** and pick the repository.
3. Open the service → **Settings → Volumes → Add Volume**. Mount it at `/data`.
4. Open **Variables** and add:
   - `DATA_DIR=/data`
   - `NEXT_PUBLIC_APP_URL=https://www.omniseller.store`
   - `ADMIN_EMAIL=admin@omniseller.store`
   - `ADMIN_PASSWORD=<a strong password>`
   - `PAYSTACK_SECRET_KEY` and `PAYSTACK_PUBLIC_KEY` when you are ready for live payments
   - `BREVO_API_KEY=<your Brevo key>` and `BREVO_SENDER_EMAIL=<your verified sender email>` so password reset emails reach every user now (no domain needed)
   - Resend: `RESEND_API_KEY=<your Resend key>` and `EMAIL_FROM="Omniseller <no-reply@omniseller.store>"`
5. Open **Settings → Networking → Generate Domain**.
6. Copy that domain into `NEXT_PUBLIC_APP_URL` and redeploy.

`railway.json` tells Railway to run `npm start` and check `/api/settings` as the health check.

### Important: keep the volume

Railway deletes the files on a server that has no volume. The SQLite database and uploaded photos must stay on the volume at `/data`. Without a volume, all accounts, products and orders are lost on each deploy.

### Paystack webhook

In your Paystack dashboard, set the webhook URL to:

```
https://www.omniseller.store/api/payments/webhook
```

## Admin and demo data

- Sign in at `/login` with `ADMIN_EMAIL` and `ADMIN_PASSWORD` (or with `omniseller.admin@gmail.com` / `osimvictorific@gmail.com`), then open `/admin`.
- Admins can add more admin emails in **Admin → Admins**. When a person with an added email signs up or signs in, the account becomes admin. If the account already exists, it switches to admin at once and `/admin` opens the dashboard. Built-in and environment admin emails cannot be removed there.
- Any signed-in customer can review any product from its product page with **Write a review** (one review per product per customer). Reviews from collected orders are still available on the Pending reviews page.
- New vendor accounts wait for admin approval. A vendor cannot add or change goods until an admin clicks **Approve** in **Admin → Vendors**. Vendors that existed before this rule was added are treated as approved. A rejected vendor can be approved later.
- The admin **Overview** shows money made, average order value, discounts, orders by stage, units waiting for pickup, units collected, stock levels, vendor applications, customers and reviews. The **Download reports** panel builds a **PDF** or **Excel** file for any period (this month, 30 days, 60 days, 6 months, 9 months, 12 months, or custom dates). The Excel file has sheets for Summary, Sales by period, Goods tracking, Top products, Orders and Stock.
- Change your admin password in Account → Change password.
