# RK International Language Academy — Official Web Platform

The official, SEO-optimized web application for **RK International Language Academy** (The Way of Success), based in Kilinochchi, Northern Province, Sri Lanka.

## Architecture

- `frontend/`: Next.js 15 App Router, TypeScript, Tailwind CSS, Lucide Icons.
  - `src/globalcss/`: Dedicated global styling (`globals.css`, `theme.css`, `typography.css`, `animations.css`).
  - `public/images/`: Structured media assets (`logo/`, `courses/`, `trainers/`, `results/`, `campus/`).
  - `src/components/`: Modular UI, layout, section, form, and SEO components.
- `backend/`: Configuration, MongoDB Mongoose data models (`Course`, `Batch`, `Enquiry`, `Student`, `Trainer`, `Testimonial`, `Post`, `Setting`, `User`), controllers, and email notification services.

## Contact & Location

- **Address**: A-9 Road, Near Theresamma Kovil, Kilinochchi, Sri Lanka
- **Hotline**: 074 0224 355 (+94 74 022 4355)
- **WhatsApp**: 94740224355
- **Email**: rkacademykili@gmail.com

## Deployment Requirements

Set these environment variables in production (`frontend/.env.local` or your hosting provider):

- `NEXTAUTH_SECRET` (required): Random secret (>= 32 characters) used to sign admin JWT sessions.
- `MONGODB_URI` (recommended for production): MongoDB connection string for a **replica set** (required for multi-document transactions).
- `RK_DATA_DIR` (optional): Custom directory for local `store.json` when running without MongoDB.
- Cloudflare R2 media storage (required for persistent cloud uploads): `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`. When configured, media upload/list/delete errors fail closed (`503`) rather than falling back to local disk.

## Initial Admin Provisioning & Password Rotation

- No default superadmin password is shipped in source code. To bootstrap an empty store with an initial `superadmin` account, set `RK_BOOTSTRAP_PASSWORD` before starting the app for the first time, then remove `RK_BOOTSTRAP_PASSWORD` after initialization.
- Rotate any existing seeded or legacy passwords immediately from `/admin/admins` (Super Admin only) or via the user management API (`PATCH /api/admin/users`).

## Backup & Restore

Backups contain sensitive user password hashes, student enquiries, and settings. Store backup files encrypted at rest with restricted permissions (`0600`) and never commit them to Git.

### Local Store (`store.json`)

```bash
# Backup (fails if destination already exists)
node scripts/store-backup.mjs backup frontend/data/store.json path/to/backup.json

# Restore (stop the application first; restores to a new file and verifies SHA-256)
node scripts/store-backup.mjs restore path/to/backup.json frontend/data/store.restored.json
```

### MongoDB Replica Set

```bash
# Backup (uses a snapshot transaction and writes with mode 0600)
node scripts/mongo-backup.mjs backup path/to/mongo-backup.json

# Restore (requires a new empty target database; verifies schema and SHA-256)
node scripts/mongo-backup.mjs restore path/to/mongo-backup.json
```
