# Deploy hotel booking on DigitalOcean

This stack uses its **own Docker network**. Postgres and Redis are not published on the host, so they will not clash with another app on `5432` / `6379`.

This droplet already has apps on **8000** and **8080** (ShopVerse). Hotel booking uses **port 9000**.

Your droplet is 1 vCPU / 2 GB. This app plus another project can be tight on RAM. The compose file sets memory limits; keep swap enabled.

## 1. Put the code on GitHub

From your laptop (PowerShell):

```powershell
cd E:\hotelbooking
git init
git add .
git commit -m "Add Docker production deploy and GitHub Actions"
# create a repo on GitHub, then:
git branch -M main
git remote add origin https://github.com/<you>/<repo>.git
git push -u origin main
```

Do **not** commit `.env.production`.

## 2. Open port 9000

In DigitalOcean: **Networking → Firewalls** (or the droplet's firewall) add inbound **TCP 9000**.

On the droplet, also:

```bash
ufw allow 9000/tcp
ufw status
```

## 3. First install on the droplet

SSH in as root, then:

```bash
bash -c "$(curl -fsSL https://raw.githubusercontent.com/<you>/<repo>/main/deploy/setup-droplet.sh)" -- https://github.com/<you>/<repo>.git
```

If curl of the raw file fails (private repo), clone first:

```bash
git clone https://github.com/<you>/<repo>.git /opt/hotelbooking
bash /opt/hotelbooking/deploy/setup-droplet.sh
```

Then open:

`http://YOUR_DROPLET_IP:9000`

Health check: `http://YOUR_DROPLET_IP:9000/api/health`

Seeded login: `guest@hotelbooking.dev` / `guest123`

Edit secrets on the server (Razorpay, DB password):

```bash
nano /opt/hotelbooking/.env.production
docker compose -p hotelbooking -f /opt/hotelbooking/docker-compose.prod.yml --env-file /opt/hotelbooking/.env.production up -d
```

If 9000 is already used, set another port:

```bash
sed -i 's/APP_PORT=9000/APP_PORT=9001/' /opt/hotelbooking/.env.production
bash /opt/hotelbooking/deploy/deploy.sh
ufw allow 9001/tcp
```

## 4. GitHub Actions CI/CD

In the GitHub repo: **Settings → Secrets and variables → Actions** add:

| Secret | Value |
| --- | --- |
| `DROPLET_HOST` | Droplet public IP |
| `DROPLET_USER` | `root` |
| `DROPLET_SSH_KEY` | Full private key (`-----BEGIN ... PRIVATE KEY-----`) |

Optional: `DROPLET_SSH_PORT` (default 22), `DROPLET_SSH_PASSPHRASE` if the key has one.

Use a **deploy key** dedicated to GitHub Actions:

On the droplet:

```bash
ssh-keygen -t ed25519 -C "github-actions-hotelbooking" -f /root/.ssh/github_actions_hotelbooking -N ""
cat /root/.ssh/github_actions_hotelbooking.pub >> /root/.ssh/authorized_keys
cat /root/.ssh/github_actions_hotelbooking
```

Paste that **private** key into `DROPLET_SSH_KEY`.

Every push to `main` SSHs in and runs `deploy/deploy.sh` (git pull + `docker compose up --build`). You can also run the workflow from the **Actions** tab.

## Useful commands

```bash
cd /opt/hotelbooking
docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production ps
docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production logs -f api
# Re-seed (WIPES hotel data)
docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production exec api node src/seed.js
```
