# Hotel Meals Manager — Railway Production Deployment Guide

This repository is configured for **three separate Railway services**:
1. **MySQL Database** (Railway Managed MySQL)
2. **Django Backend** (`backend/Dockerfile` + Gunicorn + WhiteNoise)
3. **React Frontend** (`frontend/Dockerfile` + Vite build + Nginx)

---

## 1. MySQL Database Service
1. In your Railway project, click **New → Database → Add MySQL**.
2. Railway automatically provisions private networking and exposes:
   - `MYSQLHOST`, `MYSQLPORT`, `MYSQLDATABASE`, `MYSQLUSER`, `MYSQLPASSWORD`, `MYSQL_URL`.
3. Keep public networking disabled unless temporarily needed for external migration/backup tools.

---

## 2. Django Backend Service
- **Root Directory**: `backend`
- **Builder**: Dockerfile (`backend/Dockerfile`)
- **Health Check Path**: `/health/ready/` (liveness: `/health/`)
- **Persistent Volume**: Mount a Railway Volume at `/app/media` so uploaded invoice attachments survive redeploys.
- **Release / Pre-Deploy Command** (run once per deploy, not inside `CMD`):
  ```bash
  python manage.py migrate --noinput
  ```
- **Start Command** (already set in `backend/Dockerfile` / `backend/Procfile`):
  ```bash
  gunicorn config.wsgi:application --bind 0.0.0.0:$PORT --workers 3 --timeout 60 --no-control-socket --access-logfile - --error-logfile -
  ```
- **Required Environment Variables**:
  | Variable | Value |
  | --- | --- |
  | `DJANGO_SETTINGS_MODULE` | `config.settings.production` |
  | `DJANGO_SECRET_KEY` | `<random 50+ char secret>` |
  | `DJANGO_DEBUG` | `False` |
  | `DJANGO_ALLOWED_HOSTS` | `<your-backend-domain>.up.railway.app` |
  | `CORS_ALLOWED_ORIGINS` | `https://<your-frontend-domain>.up.railway.app` |
  | `CSRF_TRUSTED_ORIGINS` | `https://<your-frontend-domain>.up.railway.app` |
  | `MYSQLHOST` | `${{MySQL.MYSQLHOST}}` |
  | `MYSQLPORT` | `${{MySQL.MYSQLPORT}}` |
  | `MYSQLDATABASE` | `${{MySQL.MYSQLDATABASE}}` |
  | `MYSQLUSER` | `${{MySQL.MYSQLUSER}}` |
  | `MYSQLPASSWORD` | `${{MySQL.MYSQLPASSWORD}}` |
  | `DJANGO_MEDIA_ROOT` | `/app/media` |
  | `SESSION_COOKIE_SAMESITE` | `None` (or `Lax` with shared parent domain) |
  | `CSRF_COOKIE_SAMESITE` | `None` (or `Lax` with shared parent domain) |

---

## 3. React Frontend Service
- **Root Directory**: `frontend`
- **Builder**: Dockerfile (`frontend/Dockerfile`)
- **Health Check Path**: `/health`
- **Required Environment Variables** (injected at build time by Vite):
  | Variable | Value |
  | --- | --- |
  | `VITE_API_BASE_URL` | `https://<your-backend-domain>.up.railway.app/api/v1` |

> **Cookie Tip**: Separate `*.up.railway.app` domains require `SameSite=None; Secure` (configured as the default in `production.py`). For maximum browser compatibility (especially Safari), consider mapping custom subdomains under the same parent domain (e.g. `app.yourdomain.com` & `api.yourdomain.com`) and setting `SESSION_COOKIE_SAMESITE=Lax`, `CSRF_COOKIE_SAMESITE=Lax`, and `SESSION_COOKIE_DOMAIN=.yourdomain.com`.

---

## 4. Safe Database Migration & Backup Procedure
1. **Backup local MySQL**:
   ```powershell
   c:\xampp\mysql\bin\mysqldump.exe -u root --single-transaction --routines --triggers hotel_meals_manager > hotel_meals_backup.sql
   ```
2. **Apply Django migrations on Railway** (via Railway CLI or Release Command):
   ```bash
   python manage.py migrate --noinput
   ```
3. **Create initial production Owner/Admin** (do **NOT** run `seed_demo_data` in production):
   ```bash
   python manage.py createsuperuser
   ```
   Then configure initial 4-digit PINs via the UI setup dialog or Django Admin (`/admin/`).
4. *(Optional)* To import existing local data into a fresh Railway MySQL database, use Railway's temporary TCP proxy (`MYSQL_PUBLIC_URL`) with `mysql < hotel_meals_backup.sql` after verifying table counts and foreign keys, then disable public TCP access.
