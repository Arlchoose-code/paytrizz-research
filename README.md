# PayTrizz Research

PayTrizz Research is an AI research and applied engineering lab platform combining public research publishing, model releases, engineering case studies, team profiles, a role-based Admin CMS & Member Portal, and a real-time `@paytrizz.com` webmail workspace powered by AWS SES, S3, and SNS.

## Features

- **Public Lab Website:** Editorial showcase for AI Models (`/models`), Applied Work (`/work`), Research Papers (`/research`), Newsroom Dispatches (`/newsroom`), Team Directory & Profiles (`/team`), About, and single-entry Contact Lab inquiry form.
- **Research-Ready Publishing:** TipTap rich text editor, KaTeX math rendering, sticky Table of Contents, reading progress bar, fullscreen image lightbox, BibTeX/APA/IEEE citation tabs, social share links, scheduled publishing, dynamic Open Graph images, sitemap, `robots.txt`, and `Ctrl+K` / `Cmd+K` global search.
- **Admin CMS & Analytics:** Full CRUD for models, work projects, publications, taxonomies, team members, inquiries, newsletter subscribers and broadcasts, email templates, site settings, SEO pages, social links, approval workflows, audit logs, and interactive dashboard charts.
- **Member Portal:** Self-service profile editing with skills, experience, education, certificates, CV PDF upload (private/public sync), draft creation, revision proposals, and personal content management.
- **Locked-Ratio Media Cropper:** Consistent framing across avatars (`1:1`), covers (`16:10`), Open Graph images (`1.91:1`), logos (`1:1` transparent PNG), and certificates (`4:3`) with drag/zoom preview.
- **Integrated Webmail:** Multi-mailbox inbox (`@paytrizz.com`), threaded replies, attachments, stars, archive, snooze, spam/trash, labels, saved reply templates, keyboard shortcuts, undo send / scheduled mail, out-of-office auto-responder, and real-time Server-Sent Events (SSE) updates.
- **Security & AWS Governance:** JWT HttpOnly cookies with refresh rotation, CSRF protection, optional Email OTP 2FA via personal email, active session revocation, new device/IP login alerts, Cloudflare Turnstile support, rate limiting, bluemonday HTML sanitization, and live DNS + AWS SESv2 Easy DKIM health checks.

## Tech Stack

- **Backend:** Go 1.27.5, Gin, GORM, MySQL, AWS SDK v2 (SESv2, S3), bluemonday, JWT
- **Frontend:** Next.js 16.5.3 (App Router), React 19, TypeScript 5.9, Tailwind CSS v4, Radix UI, TipTap v3, KaTeX, Zod, DOMPurify
- **Infrastructure:** PM2, Nginx, AWS SES / S3 / SNS, Cloudflare Turnstile

## Project Structure

```text
.
├── backend/              # Go API server, workers, models, migrations, seeders
│   ├── cmd/worker/       # Optional standalone worker entrypoint
│   ├── config/           # Environment & database config
│   ├── controllers/      # Public, Portal, Admin, Mail & SES webhook handlers
│   ├── database/         # GORM migrations & seeders
│   ├── helpers/          # Crypto, OTP, sanitization, response helpers
│   ├── middlewares/      # Auth, CORS, CSRF, rate limit, security headers
│   ├── models/           # Database models
│   ├── routes/           # API route definitions
│   ├── services/         # SES, S3, upload, mail, auth & business logic
│   ├── storage/          # Runtime storage placeholders (media & private)
│   ├── structs/          # Request/response DTOs & validators
│   └── workers/          # Mail queue, email outbox & ISR revalidation workers
├── frontend/             # Next.js App Router web application & BFF proxy
│   ├── app/              # Public, auth, admin, portal, webmail & API routes
│   ├── components/       # UI, public, admin, portal, mail & shared components
│   ├── hooks/            # Auth & draft autosave hooks
│   ├── lib/              # API client, SEO, OG generator, settings & utils
│   └── types/            # Shared TypeScript interfaces
├── ecosystem.config.js   # PM2 process config (2-process fork + cluster mode)
└── nginx.conf            # Production Nginx reverse proxy & SSE config
```

## Local Development

### Prerequisites

- Go 1.27+
- Node.js 22+ and npm
- MySQL 8+ (local or Laragon)

### 1. Backend Setup

```bash
cd backend
cp .env.example .env
# Update DB credentials and secrets in backend/.env
go mod download
go run main.go
```

By default, the backend runs on `http://localhost:8080` and runs database migrations automatically on startup. Set `RUN_WORKERS_IN_PROCESS=true` to execute background mail, outbox, and revalidation workers inside the same process for real-time SSE delivery.

### 2. Frontend Setup

```bash
cd frontend
cp .env.example .env
# Ensure BACKEND_INTERNAL_URL and REVALIDATE_SECRET match your backend config
npm install
npm run dev
```

The frontend runs on `http://localhost:3000`.

### 3. Tests & Quality Checks

```bash
# Backend
cd backend
go vet ./...
go test ./...

# Frontend
cd frontend
npx tsc --noEmit
npm run lint
npm run build
```

## Production Deployment

1. Copy `backend/.env.example` to `backend/.env` (or `.env.production`) and `frontend/.env.example` to `frontend/.env` with strong generated secrets, MySQL credentials, AWS SES/S3/SNS settings, and Turnstile keys.
2. Build the backend binary (`go build -o paytrizz-backend main.go`) and frontend bundle (`npm run build`).
3. Configure Nginx using `nginx.conf` (ensure `proxy_buffering off` for SSE streams and restrict `/storage/media/` for public uploads only).
4. Start both services with PM2:
   ```bash
   pm2 start ecosystem.config.js
   ```
   Keep the backend in single-instance `fork` mode with `RUN_WORKERS_IN_PROCESS=true` so the mail queue worker shares the in-memory SSE hub.
5. Configure your AWS SES Identity with Easy DKIM and custom MAIL FROM, then point your SNS topic (inbound + bounce/complaint/delivery feedback) to `https://<your-domain>/hooks/ses/inbound`.

## Security Notice

Never commit `.env`, `.env.production`, private keys, credentials, or uploaded user files to version control. Always generate fresh secrets for production environments and rotate keys if they are ever exposed.
