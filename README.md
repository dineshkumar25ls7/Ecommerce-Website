# JVLcart

A full-stack shopping website built from the supplied JVLcart React and Express project. The catalog contains the seven original items and 43 additional electronics. Prices are sample amounts in INR. Stock quantities are for the demo store. Product imagery for the new entries comes from [DummyJSON](https://dummyjson.com/), [Fake Store API](https://fakestoreapi.com/) and [Adafruit Industries](https://www.adafruit.com/).

## Publish from GitHub

[Open the current JVLcart storefront](https://jvlcart-port3000.blondewhale64.chatgpt.site)

The GitHub repository holds the source. Cloudflare Workers serves the React app and API together, and Cloudflare D1 stores orders, accounts and stock. A new database starts with 50 sample products and no customer accounts or orders.

### 1. Put the project on GitHub

If you already have this repository on GitHub, continue to step 2. If you downloaded the ZIP, extract it and open a terminal inside the JVLcart folder containing `package.json`. With Git and the GitHub CLI installed, run each command below. The last command creates a private repository in your own GitHub account and uploads the files. For an existing empty repository, use the two commands GitHub displays under **push an existing repository** in place of the last command. You can paste the live store URL above into the repository’s **About → Website** field.

```sh
gh auth login
git init -b main
git add .
git commit -m "Add JVLcart ecommerce store"
gh repo create JVLcart --private --source=. --remote=origin --push
```

### 2. Set up the database

In your Cloudflare dashboard, open **D1 SQL Database** and create a database named `jvlcart-db`. Copy its database ID. In the GitHub repository, edit `wrangler.jsonc`, replace the sample `database_id` with the ID you copied, and commit the change to `main`. Keep the binding name `DB`.

### 3. Connect GitHub to hosting

In the Cloudflare dashboard, go to **Workers & Pages → Create application** and select **GitHub**. Authorize access to your JVLcart repository, select it, then use the settings below.

| Setting | Value |
| --- | --- |
| Worker name | `jvlcart` (must match the name in `wrangler.jsonc`) |
| Production branch | `main` |
| Root directory | Repository root |
| Build command | `npm run check && npm run build` |
| Deploy command | `npm run deploy` |
| Build environment variable | `NODE_VERSION=24` |

Choose a build token that can deploy Workers and edit D1 databases in this account. Select **Save and Deploy**. The deploy command applies pending database migrations, then publishes the Worker. Open the resulting `workers.dev` URL and check that the 50 products appear. New commits to `main` trigger another deployment.

### 4. Set up admin and checkout

In the Worker's **Settings → Variables and Secrets**, add `ADMIN_EMAIL` (an unused email address) and `ADMIN_PASSWORD` (a strong password) as runtime secrets. Apply the settings and visit `/admin` on your new store to sign in. The new deployment uses its own store admin account.

Checkout starts in demo mode. You can test the full flow by creating a customer account, placing a demo order, changing its shipment status in **Admin → Fulfillment**, and checking the update under **Orders**. For Razorpay, use the runtime secret names in the checkout section below. Keep passwords and payment credentials in the host's secret settings.

[Cloudflare's GitHub deployment guide](https://developers.cloudflare.com/workers/ci-cd/builds/) · [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/)

## Run locally

Install Node.js 24, extract the project, and open a terminal in the folder containing this README.

```sh
npm ci
npm start
```

Open http://localhost:3000. This runs the storefront and backend together. SQLite keeps accounts, stock and orders in `.local/shop.sqlite` between restarts. The first catalog request loads the sample products. Use **Sign in → Create an account** to try checkout. Cash-on-delivery and online demo orders can be tested without a payment provider.

## Project layout

| Location | Purpose |
| --- | --- |
| `frontend/src` | React customer storefront and administrator screens |
| `frontend/public` | Product images and public assets |
| `server/api.mjs` | JavaScript API used by the hosted site and the default local server |
| `server/schema.js` and `drizzle` | SQLite/D1 database schema and migrations |
| `backend` | Original Express and MongoDB backend for the alternative MERN setup |
| `backend/data/products.json` | Original sample catalog |

The hosted site runs the JavaScript API on a Cloudflare Worker with D1 database storage. Customer accounts can browse, buy and see their own order history. The backend computes totals using the stored prices and checks stock at checkout. Cancelling an eligible order returns the items to stock. The shopping bag is saved on the current browser. The hosted checkout defaults to demo payments. Delivery estimates start five calendar days after placement using India Standard Time. The fulfillment dashboard lets an administrator set a revised delivery date, assign a carrier and tracking number, and record shipment milestones. Tracking reflects updates entered by the store.

## Store administration

Open `/admin` and sign in using the store administrator email and password configured on the server. Choose **Products** to edit the catalog or **Fulfillment** to update a shipment.

## Run the Express and MongoDB version

Start a local MongoDB instance or provide your own connection string. Copy `backend/config/config.env.example` to `backend/config/config.env`. Supply a long random JWT secret and a connection string. An optional admin account can be created by setting the admin email and password before seeding.

```sh
npm ci
npm ci --prefix backend
npm run seed
npm run build
npm run prod
```

Open http://localhost:8000. Seed a fresh demo database. The original seeder replaces its product records. Razorpay support remains in the Express implementation for separately configured deployments. The included config uses demo payments.

## Verification

```sh
npm run check
```

The checks exercise account creation and login, server-calculated prices, cart checkout, duplicate submissions, concurrent inventory updates, order history, cancellation and restocking, demo payments, and administrator permissions. They use an isolated in-memory database.

## Checkout and order tracking

Online orders open `/payment/:id`. Cash-on-delivery orders open `/track/:id`. Customers can revisit both through **Orders**. **Admin → Fulfillment** updates the status, carrier, tracking number and delivery estimate. The customer sees the recorded delivery date once the order is marked delivered.

Hosted demo mode works without payment credentials. To connect your own Razorpay account, configure `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` on the server. Use test keys for validation. The hosted API verifies the callback signature, amount, currency and captured status. Where the payment provider can reach the site, configure the payment.captured webhook at `/api/v1/payment/webhook` with `RAZORPAY_WEBHOOK_SECRET`. A private site's access gate can prevent third-party webhooks. The payment page also checks the gateway when an outstanding payment is reopened.
