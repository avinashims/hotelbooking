# Hotel Booking — Complete Deploy Guide (GitHub + Docker + CI/CD)

Step-by-step guide to push this project to GitHub, run it on a server with Docker, and redeploy automatically with GitHub Actions.

**Repo:** `https://github.com/avinashims/hotelbooking.git`  
**Production URL:** `http://YOUR_SERVER_IP:9000`  
**Health check:** `http://YOUR_SERVER_IP:9000/api/health`

---

## What gets deployed

| Service | Role | Public port |
| --- | --- | --- |
| `web` | React UI (nginx) | **9000** |
| `api` | Node.js Express API | internal only |
| `postgres` | PostgreSQL 16 | internal only |
| `redis` | Redis cache + jobs | internal only |
| `pgadmin` | Browser database UI (optional) | **5050** |

Postgres and Redis are **not** exposed on the internet. Only the app (9000) and optional pgAdmin (5050) need firewall rules.

---

## Architecture (blue-green — zero downtime)

```
Users → host nginx :9000 (router)
           ├─ Blue  stack → 127.0.0.1:9001 (api + web)
           └─ Green stack → 127.0.0.1:9002 (api + web)
                    │
                    └─ shared: postgres + redis + pgadmin (docker-compose.data.yml)
```

Every push to `main`:

1. GitHub Actions builds **API** and **web** Docker images
2. Images are pushed to **GitHub Container Registry** (`ghcr.io`)
3. The workflow SSHs into the server and runs `deploy/blue-green.sh`
4. New version deploys to the **inactive** slot (Blue or Green)
5. Health check passes → nginx switches traffic → old slot stops

**Rollback:** `bash /opt/hotelbooking/deploy/blue-green.sh rollback`

---

## Prerequisites

### On your laptop (Windows)

- [Git](https://git-scm.com/)
- Project folder, e.g. `D:\hotelbooking` or `C:\hotelbooking`
- GitHub account

### On the server (Ubuntu droplet)

- Ubuntu 22.04+ (DigitalOcean, AWS, etc.)
- Root SSH access
- At least **1 vCPU / 2 GB RAM**
- Port **9000** free (this app uses 9000; other apps can use 80, 8000, 8080, etc.)

---

## Part 1 — Push code to GitHub

### Step 1.1 — Create a GitHub repository

1. Go to [https://github.com/new](https://github.com/new)
2. Repository name: `hotelbooking`
3. Keep it **Private** or **Public**
4. Do **not** add README, .gitignore, or license (this repo already has them)
5. Click **Create repository**

### Step 1.2 — Push from your PC

Open PowerShell in your project folder:

```powershell
cd D:\hotelbooking

git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/avinashims/hotelbooking.git
git push -u origin main
```

If the repo already exists and has commits:

```powershell
cd D:\hotelbooking
git add .
git commit -m "Your change description"
git push origin main
```

### Step 1.3 — Files you must NOT commit

These stay on the server only (already in `.gitignore`):

- `.env`
- `.env.production`
- `.env.images`

**Never** commit real passwords, JWT secrets, or Razorpay keys.

### Step 1.4 — CRLF warnings on Windows

When you run `git add .`, you may see:

```
warning: in the working copy of 'deploy/deploy.sh', CRLF will be replaced by LF
```

This is **normal**. Git converts Windows line endings to Linux format so scripts work on the server. You can ignore it and continue.

---

## Part 2 — First deploy on the server (blue-green)

**Recommended:** blue-green setup for zero-downtime deploys. Needs ~2 GB RAM (tight but works).

### Step 2.1 — Open firewall ports

**DigitalOcean:** Networking → Firewalls → Inbound rules:

| Type | Port | Source |
| --- | --- | --- |
| TCP | 22 | Your IP (SSH) |
| TCP | 9000 | All IPv4 (app) |
| TCP | 5050 | Your IP (pgAdmin, optional) |

**On the server (SSH as root):**

```bash
ufw allow OpenSSH
ufw allow 9000/tcp
ufw allow 5050/tcp
ufw enable
ufw status
```

### Step 2.2 — SSH into the server

From your PC:

```powershell
ssh root@YOUR_SERVER_IP
```

Example: `ssh root@165.22.209.200`

### Step 2.3 — Run blue-green setup (one time)

**Option A — Public repo:**

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/avinashims/hotelbooking/main/deploy/setup-blue-green.sh)"
```

**Option B — Private repo:**

```bash
git clone https://github.com/avinashims/hotelbooking.git /opt/hotelbooking
bash /opt/hotelbooking/deploy/setup-blue-green.sh
```

This script:

1. Installs Docker and **host nginx** (traffic router on port 9000)
2. Stops the legacy single-stack containers (keeps database volumes)
3. Starts shared **postgres**, **redis**, **pgadmin** (`docker-compose.data.yml`)
4. Deploys **Blue** on internal port 9001
5. Configures nginx to route public port 9000 → Blue
6. Seeds demo data

**Legacy single-stack setup** (brief downtime on deploy): use `deploy/setup-droplet.sh` instead.

### Step 2.4 — Verify the app

```bash
curl -sS http://127.0.0.1:9000/api/health
```

Expected JSON:

```json
{"success":true,"status":"ok","postgres":"connected","redis":"connected",...}
```

Open in your browser:

- App: `http://YOUR_SERVER_IP:9000`
- Health: `http://YOUR_SERVER_IP:9000/api/health`

**Demo logins (after seed):**

| Role | Email | Password |
| --- | --- | --- |
| Guest | `guest@hotelbooking.dev` | `guest123` |
| Admin | `admin@hotelbooking.dev` | `admin123` |
| Partner | `partner@hotelbooking.dev` | `partner123` |

### Migrate an existing server to blue-green

If the app already runs with `docker-compose.prod.yml` on port 9000:

```bash
cd /opt/hotelbooking
git pull origin main
bash deploy/setup-blue-green.sh
```

Database volumes are reused (`hotelbooking_postgres_data`). The public URL stays `http://YOUR_SERVER_IP:9000`.

### Blue-green commands

```bash
cd /opt/hotelbooking

# Deploy new version (CI/CD runs this automatically)
bash deploy/blue-green.sh deploy

# Instant rollback to previous slot
bash deploy/blue-green.sh rollback

# Show active slot and container status
bash deploy/blue-green.sh status
```

| Slot | Internal port | Compose project |
| --- | --- | --- |
| Blue | 9001 | `hotelbooking-blue` |
| Green | 9002 | `hotelbooking-green` |
| Public router | 9000 | host nginx |

---

```bash
nano /opt/hotelbooking/.env.production
```

Important values:

```env
APP_PORT=9000
POSTGRES_USER=hotel
POSTGRES_PASSWORD=hoteldbpass
POSTGRES_DB=hotelbooking
JWT_SECRET=<long-random-string>
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...
```

**Password rules:** Use only letters and numbers for `POSTGRES_PASSWORD`. Avoid `$`, `@`, `#`, `/`, `%` — they break database URLs and cause **502 Bad Gateway**.

After editing:

```bash
cd /opt/hotelbooking

# Sync DB password with .env.production (if you changed it)
docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production exec postgres \
  psql -U hotel -d hotelbooking -c "ALTER USER hotel PASSWORD 'hoteldbpass';"

docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production up -d
```

---

## Part 3 — Set up CI/CD (GitHub Actions)

After Part 2, the server runs the app. Part 3 makes every `git push` redeploy automatically.

### Step 3.1 — Create a deploy SSH key on the server

SSH into the server as root:

```bash
ssh-keygen -t ed25519 -C "github-actions-hotelbooking" -f /root/.ssh/github_actions_hotelbooking -N ""
cat /root/.ssh/github_actions_hotelbooking.pub >> /root/.ssh/authorized_keys
chmod 600 /root/.ssh/authorized_keys
cat /root/.ssh/github_actions_hotelbooking
```

Copy the **entire private key** output (from `-----BEGIN OPENSSH PRIVATE KEY-----` to `-----END OPENSSH PRIVATE KEY-----`).

### Step 3.2 — Add GitHub Actions secrets

1. Open `https://github.com/avinashims/hotelbooking`
2. **Settings → Secrets and variables → Actions → New repository secret**

| Secret name | Value |
| --- | --- |
| `DROPLET_HOST` | Server IP, e.g. `165.22.209.200` |
| `DROPLET_USER` | `root` |
| `DROPLET_SSH_KEY` | Full private key from Step 3.1 |

Optional (only if your key has a passphrase):

| Secret name | Value |
| --- | --- |
| `DROPLET_SSH_PASSPHRASE` | Your key passphrase |

### Step 3.3 — How CI/CD works

Workflow file: `.github/workflows/deploy.yml`

**On every push to `main`:**

1. **Build job** — builds and pushes Docker images:
   - `ghcr.io/avinashims/hotelbooking-api:latest`
   - `ghcr.io/avinashims/hotelbooking-web:latest`
2. **Deploy job** — SSHs to the server and runs `deploy/deploy.sh`:
   - `git pull` latest code
   - Writes `.env.images` with image tags
   - `docker compose pull api web`
   - `docker compose up -d`
   - Waits for `/api/health` to pass

**On pull requests:** only builds images (no deploy).

**Manual deploy:** GitHub → **Actions → CI/CD → Run workflow**.

### Step 3.4 — Test CI/CD

On your PC:

```powershell
cd D:\hotelbooking
git add .
git commit -m "Test CI/CD deploy"
git push origin main
```

Watch progress: `https://github.com/avinashims/hotelbooking/actions`

Both **Build Docker images** and **Deploy to server** should be green.

### Step 3.5 — CI failure: `.env.production not found`

The workflow copies `.env.production.example` to `.env.production` **only for the compose validation step** in GitHub Actions. The real `.env.production` lives on the server at `/opt/hotelbooking/.env.production` and is never committed.

---

## Part 4 — Access PostgreSQL (pgAdmin in browser)

Do **not** expose Postgres port 5432 on the internet. Use the built-in pgAdmin container.

### Step 4.1 — Ensure pgAdmin is running

On the server:

```bash
cd /opt/hotelbooking
docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production ps
```

You should see `pgadmin` running. If not:

```bash
docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production up -d pgadmin
ufw allow 5050/tcp
```

### Step 4.2 — Open pgAdmin

URL: `http://YOUR_SERVER_IP:5050`

Login (from `.env.production`):

- Email: `admin@hotelbooking.dev`
- Password: `admin123` (change in `.env.production` for production)

### Step 4.3 — Register the database server

In pgAdmin: **Register → Server**

**General tab**

- Name: `hotelbooking`

**Connection tab**

| Field | Value |
| --- | --- |
| Host name/address | `postgres` |
| Port | `5432` |
| Maintenance database | `hotelbooking` |
| Username | `hotel` |
| Password | value of `POSTGRES_PASSWORD` in `.env.production` |

**Do not** use `127.0.0.1` or the droplet IP as host. Use hostname `postgres` (Docker network name).

If password fails, reset on the server:

```bash
docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production exec postgres \
  psql -U hotel -d hotelbooking -c "ALTER USER hotel PASSWORD 'hoteldbpass';"
```

---

## Part 5 — Day-to-day workflow

### Deploy a code change

```powershell
# On your PC
git add .
git commit -m "Describe your change"
git push origin main
```

GitHub Actions deploys automatically. Check `http://YOUR_SERVER_IP:9000/api/health` after ~2–5 minutes.

### Manual deploy on the server (without GitHub)

```bash
cd /opt/hotelbooking
git pull origin main
bash deploy/deploy.sh
```

### View logs

```bash
cd /opt/hotelbooking
docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production ps
docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production logs -f api
docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production logs -f web
```

### Restart everything

```bash
cd /opt/hotelbooking
docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production restart
```

### Re-seed database (wipes hotel data)

```bash
docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production exec api node src/seed.js
```

### Connect to Postgres from the server (no pgAdmin)

```bash
docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production exec postgres psql -U hotel -d hotelbooking
```

---

## Part 6 — Troubleshooting

### 502 Bad Gateway on `/api/health`

Nginx (web) is up but the API container is crashing.

```bash
cd /opt/hotelbooking
docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production ps
docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production logs --tail 100 api
```

Common cause: `POSTGRES_PASSWORD` in `.env.production` does not match the actual DB password, or the password contains special characters (`$`, `@`, `#`).

Fix:

```bash
docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production exec postgres \
  psql -U hotel -d hotelbooking -c "ALTER USER hotel PASSWORD 'hoteldbpass';"
sed -i 's/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=hoteldbpass/' .env.production
docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production up -d api
```

### CI/CD fails: `App folder missing`

Run the first-time setup on the server (Part 2) before enabling CI/CD.

### CI/CD fails: SSH connection refused

- Check `DROPLET_HOST` is the correct IP
- Check `DROPLET_SSH_KEY` is the full private key
- Ensure port 22 is open in the cloud firewall

### Port 9000 already in use

Change app port in `.env.production`:

```bash
sed -i 's/APP_PORT=9000/APP_PORT=9001/' /opt/hotelbooking/.env.production
ufw allow 9001/tcp
bash /opt/hotelbooking/deploy/deploy.sh
```

### pgAdmin: connection refused on :5050

```bash
docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production up -d pgadmin
ufw allow 5050/tcp
```

Also open TCP 5050 in the DigitalOcean cloud firewall.

### pgAdmin: password authentication failed for user "hotel"

The password in pgAdmin does not match `POSTGRES_PASSWORD` in `.env.production`. Reset with the `ALTER USER` command in Part 4.

---

## Part 7 — Dockerfiles in this project

| File | Builds | Runs |
| --- | --- | --- |
| `Dockerfile` | API (Express) | `node src/server.js` |
| `frontend/Dockerfile` | React UI (nginx) | nginx on port 80 |
| `Dockerfile.worker` | Background jobs (BullMQ) | `node src/jobs/workers.js` |

### API Dockerfile (`Dockerfile`)

```dockerfile
FROM node:20-alpine          # Base: Node 20 on small Linux
WORKDIR /app                 # Folder inside container
COPY package.json package-lock.json ./
RUN npm ci --omit=dev        # Install production deps only
COPY src ./src               # Copy app code
ENV NODE_ENV=production
EXPOSE 3000                  # API port (internal)
CMD ["node", "src/server.js"] # Start command
```

Build locally:

```bash
docker build -t hotelbooking-api .
docker run -p 3000:3000 --env-file .env hotelbooking-api
```

### Frontend Dockerfile (`frontend/Dockerfile`)

Two stages: **build** React with Node, then serve static files with **nginx**.

```bash
docker build -f frontend/Dockerfile -t hotelbooking-web .
```

### Worker Dockerfile (`Dockerfile.worker`)

Same dependencies as the API, but starts the BullMQ worker process instead of HTTP:

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY src ./src
ENV NODE_ENV=production
CMD ["node", "src/jobs/workers.js"]
```

Build locally:

```bash
docker build -f Dockerfile.worker -t hotelbooking-worker .
```

### Run worker as a separate container (optional)

By default, workers run **inside the API** (`RUN_WORKERS=true`). On a busy server you can split them:

1. In `.env.production` on the server:

```env
RUN_WORKERS=false
```

2. Start stack **with** the worker profile:

```bash
cd /opt/hotelbooking
docker compose -p hotelbooking --profile worker \
  -f docker-compose.prod.yml --env-file .env.production up -d --build
```

3. Check logs:

```bash
docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production logs -f worker
```

**Important:** If `RUN_WORKERS=false` but you forget `--profile worker`, no jobs will run. Only enable this when you need a separate worker container.

### `.dockerignore`

Keeps images small and fast to build — excludes `node_modules`, `.git`, `.env`, etc.

---

## Quick reference

| Item | Value |
| --- | --- |
| Repo | `https://github.com/avinashims/hotelbooking.git` |
| Server app path | `/opt/hotelbooking` |
| Compose file | `docker-compose.prod.yml` |
| Env file (server) | `/opt/hotelbooking/.env.production` |
| App URL | `http://YOUR_SERVER_IP:9000` |
| Health | `http://YOUR_SERVER_IP:9000/api/health` |
| pgAdmin | `http://YOUR_SERVER_IP:5050` |
| DB user | `hotel` |
| DB name | `hotelbooking` |
| GHCR images | `ghcr.io/avinashims/hotelbooking-api`, `ghcr.io/avinashims/hotelbooking-web` |

---

## Checklist

- [ ] Code pushed to GitHub `main`
- [ ] Server: Docker installed, app at `/opt/hotelbooking`
- [ ] Firewall: TCP 9000 (and 5050 for pgAdmin) open
- [ ] `.env.production` edited on server (strong passwords, no special chars in DB password)
- [ ] `http://YOUR_SERVER_IP:9000/api/health` returns `"postgres":"connected"`
- [ ] GitHub secrets: `DROPLET_HOST`, `DROPLET_USER`, `DROPLET_SSH_KEY`
- [ ] Push to `main` → GitHub Actions green → site updated
