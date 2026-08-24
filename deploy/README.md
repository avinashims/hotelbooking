# Deploy hotel booking with GitHub Actions + Docker

Flow:

1. Push to `main` on GitHub
2. GitHub Actions builds API and web images and pushes them to **GitHub Container Registry** (`ghcr.io`)
3. The workflow SSHs into your server, pulls those images, and runs `docker compose`

Postgres and Redis stay on the Docker network (not published on the host). The app listens on **port 9000**.

Your droplet is 1 vCPU / 2 GB. Building images in GitHub Actions keeps RAM free on the server. Compose still sets memory limits; keep swap enabled.

## 1. Code on GitHub

Repo: `https://github.com/avinashims/hotelbooking.git`

Do **not** commit `.env.production` or `.env.images`.

## 2. First install on the server

Open **TCP 9000** in the cloud firewall, then SSH in as root:

```bash
ufw allow 9000/tcp
bash -c "$(curl -fsSL https://raw.githubusercontent.com/avinashims/hotelbooking/main/deploy/setup-droplet.sh)" -- https://github.com/avinashims/hotelbooking.git
```

If the repo is private, clone with a token or SSH URL, then:

```bash
git clone https://github.com/avinashims/hotelbooking.git /opt/hotelbooking
bash /opt/hotelbooking/deploy/setup-droplet.sh
```

Then open:

`http://YOUR_SERVER_IP:9000`

Health check: `http://YOUR_SERVER_IP:9000/api/health`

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

## 3. GitHub Actions CI/CD

In the GitHub repo: **Settings → Secrets and variables → Actions** add:

| Secret | Value |
| --- | --- |
| `DROPLET_HOST` | Server public IP |
| `DROPLET_USER` | `root` |
| `DROPLET_SSH_KEY` | Full private key (`-----BEGIN ... PRIVATE KEY-----`) |

Optional: `DROPLET_SSH_PASSPHRASE` if the key has one.

Images are pushed with `GITHUB_TOKEN` (no extra registry secret). Packages live at:

- `ghcr.io/avinashims/hotelbooking-api`
- `ghcr.io/avinashims/hotelbooking-web`

If the repo is private, make those GHCR packages visible to the Actions token (they are linked to this repo by default).

### Deploy SSH key

On the server:

```bash
ssh-keygen -t ed25519 -C "github-actions-hotelbooking" -f /root/.ssh/github_actions_hotelbooking -N ""
cat /root/.ssh/github_actions_hotelbooking.pub >> /root/.ssh/authorized_keys
cat /root/.ssh/github_actions_hotelbooking
```

Paste that **private** key into `DROPLET_SSH_KEY`.

Every push to `main` builds images, SSHs in, and runs `deploy/deploy.sh` (git pull + `docker compose pull` + `up`). You can also run **CI/CD** from the **Actions** tab.

## Useful commands

```bash
cd /opt/hotelbooking
docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production ps
docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production logs -f api
# Re-seed (WIPES hotel data)
docker compose -p hotelbooking -f docker-compose.prod.yml --env-file .env.production exec api node src/seed.js
```
