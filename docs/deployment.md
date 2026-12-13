# Deployment guide

The frontend (`web/`) runs on Vercel and the API (`api/`) runs on Railway. The API connects to a hosted PostgreSQL database. This guide lists the exact settings, the order to follow, and how to check and undo the deployment.

Real values (database URL, signing secret, passwords) are typed into the providers' settings pages. They never go into this repository.

## What you need

- A Vercel account and a Railway account, each connected to the GitHub repository.
- The PostgreSQL connection string the API will use. This project deploys against the existing development database, so the live app and your local runs share data.
- A new random signing secret for production tokens. Generate it once:

  ```sh
  node -p "require('node:crypto').randomBytes(32).toString('hex')"
  ```

## Order of operations

Each service needs the other's address, so deploy in this order and fill in the cross references at the end.

1. Deploy the API on Railway.
2. Deploy the frontend on Vercel with the API's address.
3. Give the API the frontend's address (CORS).
4. Verify.

## 1. API on Railway

Create a project and add a service from the GitHub repository, then open the service's **Settings**.

| Setting | Value |
| --- | --- |
| Root directory | `/api` |
| Config file path | `/api/railway.json` (the config file does not follow the root directory, so give the full path from the repository root) |
| Start command | `npm start` (set by `railway.json`) |
| Pre-deploy command | `npm run migrate` (set by `railway.json`). It applies pending migrations before each release and is safe to repeat. |
| Healthcheck path | `/api/health` (set by `railway.json`) |
| Networking | Generate a public domain, for example `https://your-api.up.railway.app` |

Under **Variables**, add:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | The PostgreSQL connection string |
| `JWT_SECRET` | The random secret generated above |
| `CLIENT_ORIGIN` | The frontend origin from step 2. Leave it unset for the first deploy. |

Do not set `PORT` (Railway provides it) and do not set `NODE_ENV=test`. `TEST_DATABASE_URL` is not needed in production.

Deploy. The first release runs the migration step. Against the existing development database it records the three existing tables and changes no data.

## 2. Frontend on Vercel

Import the repository as a new project.

| Setting | Value |
| --- | --- |
| Root directory | `web` |
| Framework preset | Vite |
| Build command | `npm run build` (also set by `web/vercel.json`) |
| Output directory | `dist` (also set by `web/vercel.json`) |

Add one environment variable before the first build:

| Variable | Value |
| --- | --- |
| `VITE_API_BASE_URL` | The Railway domain from step 1, with no trailing slash |

The value is built into the bundle, so changing it later needs a redeploy. `web/vercel.json` rewrites every path except `/assets/` to `index.html`, so direct links and refreshes on routes such as `/events/manage` work.

## 3. Connect the API to the frontend

In Railway, set `CLIENT_ORIGIN` to the Vercel production origin, for example `https://your-app.vercel.app`, with no trailing slash and no path. Redeploy the service. The API names exactly this one origin in its CORS header, so browser requests from preview deployments or other domains are blocked by design.

## 4. Verify

Replace the two addresses with your own.

```sh
API=https://your-api.up.railway.app
WEB=https://your-app.vercel.app

# The API is healthy
curl -s "$API/api/health"                      # {"status":"ok"}

# CORS names the frontend origin. The API always answers with its one configured origin,
# so a request from any other site gets a header that does not match and the browser blocks it.
curl -s -i -X OPTIONS "$API/api/auth/login" \
  -H "Origin: $WEB" -H "Access-Control-Request-Method: POST" | grep -i access-control-allow-origin
# Expected: access-control-allow-origin: https://your-app.vercel.app

# The frontend serves a deep link
curl -s -o /dev/null -w "%{http_code}\n" "$WEB/events/manage"   # 200
```

In a browser, open the Vercel address, then check:

- The home page shows **API connected**.
- Sign in as the demo customer and as the demo admin.
- Refresh on `/bookings` and on `/events/manage` and stay on the page.
- Book one ticket, see it in **My Bookings**, then cancel it.

## Data and accounts

The deployment uses the existing database, so the demo events and the demo accounts are already there and nothing needs seeding. For a brand new database, run these from `api/` with `DATABASE_URL` and the `DEMO_ADMIN_*` values in the environment:

```sh
npm run migrate
npm run seed:demo-admin
ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/generate-events.mjs
```

### Rotating the demo passwords

There is no change-password endpoint, so rotate a demo password by writing a new bcrypt hash. Run this from `api/`, enter the new password when prompted, and run the printed `UPDATE` in the database console:

```sh
node --input-type=module -e "
import { hash } from 'bcryptjs';
import { createInterface } from 'node:readline/promises';
const rl = createInterface({ input: process.stdin, output: process.stdout });
const password = await rl.question('New password (15 to 72 bytes): ');
rl.close();
console.log(\"UPDATE users SET password_hash = '\" + await hash(password, 10) + \"' WHERE email = '<account email>';\");
"
```

Rotate both demo passwords after the screenshots and the final verification, and before sharing the live address.

## Roll back

- **API:** open the service's **Deployments** tab and redeploy the previous successful deployment. A failed health check keeps the previous deployment serving traffic automatically. Migrations only add tables and are not reversed.
- **Frontend:** in Vercel **Deployments**, promote the previous production deployment.
- **Take it offline:** remove the Railway service and the Vercel project. The repository and the database are not affected.

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| Railway build log says **Railpack could not determine how to build the app** and lists `api/`, `web/`, `docs/` and `specs/` | The service is building the repository root, which has no `package.json`. Set the service's **Root Directory** to `/api` (Settings, Source), set the config file path to `/api/railway.json`, and redeploy. |
| Railway deploy fails after the build with `Migration failed:` | Read the message in the deploy log. It never includes connection details. Check that `DATABASE_URL` is set on the service and reachable from Railway. |
| Health check fails and the previous deployment keeps serving | The service must listen on the `PORT` Railway provides (the API already does) and `/api/health` must return 200. Check the deploy log for a startup error. |
| Browser shows a CORS error on the Vercel site | `CLIENT_ORIGIN` on Railway must equal the Vercel origin exactly, with `https://` and no trailing slash or path. Redeploy the API after changing it. |
| Vercel site loads but every request fails or shows **Unable to connect to the API** | `VITE_API_BASE_URL` was missing or wrong at build time. Set it for the **Production** environment in Vercel (Settings, Environment Variables) and redeploy, because the value is built into the bundle. To confirm the cause, download the site's JavaScript file and search it for your API address. If the address is missing and the text `Missing API base URL` is present, the variable was not available during the build. |
| A page such as `/events/manage` returns 404 on refresh | `web/vercel.json` was not picked up. Confirm the Vercel project's **Root Directory** is `web`. |

## Notes

- Railway checks the health path only while a deployment starts. It does not monitor it afterward.
- If the first Railway release fails, read the deploy log for `Migration failed:`. The message never includes connection details.
- Tokens are signed with `JWT_SECRET`. Changing it signs every user out.
