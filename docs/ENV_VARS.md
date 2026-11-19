# Environment Variables Reference Guide

This document describes all environment variables used across the Younora Backend platform.

---

## 1. Core Server & Infrastructure

| Variable | Type | Default | Description |
|---|---|---|---|
| `NODE_ENV` | `enum` | `development` | Operating environment (`development`, `test`, `staging`, `production`). |
| `PORT` | `number` | `5000` | Port on which the Express HTTP and WebSocket server listens. |
| `API_PREFIX` | `string` | `/api/v1` | Global prefix for all REST API endpoints. |
| `CORS_ORIGIN` | `string` | `http://localhost:3000,http://localhost:5173` | Comma-separated list of allowed origins (e.g. Next.js storefront, CRM dashboard). |
| `STOREFRONT_URL` | `string` | `http://localhost:3000` | Base URL of customer web storefront used in emails and notifications. |
| `LOG_LEVEL` | `enum` | `info` | Pino logging level (`fatal`, `error`, `warn`, `info`, `debug`, `trace`, `silent`). |

---

## 2. Database Connection

| Variable | Type | Required | Description |
|---|---|---|---|
| `MONGODB_URI` | `string` | **Yes** | MongoDB connection URI (`mongodb://...` or `mongodb+srv://...`). Must point to a replica set for multi-document transaction support. |

---

## 3. Rate Limiting

| Variable | Type | Default | Description |
|---|---|---|---|
| `RATE_LIMIT_WINDOW_MS` | `number` | `900000` (15m) | Window size for the global IP rate limiter in milliseconds. |
| `RATE_LIMIT_MAX` | `number` | `100` | Maximum requests permitted per window per IP. |

*Note: Sensitive endpoints (e.g. `/auth/*`, `/checkout/order`, `/store/batch/*`) use specialized stricter sub-limiters configured in code.*

---

## 4. Authentication & Security

| Variable | Type | Default / Requirement | Description |
|---|---|---|---|
| `JWT_ACCESS_SECRET` | `string` | Min 32 chars | Secret key for signing short-lived JWT access tokens. |
| `JWT_REFRESH_SECRET` | `string` | Min 32 chars | Secret key for signing refresh tokens stored in HTTP-only cookies. |
| `JWT_ACCESS_EXPIRY` | `string` | `15m` | Lifetime of access tokens. |
| `JWT_REFRESH_EXPIRY` | `string` | `7d` | Lifetime of refresh tokens. |
| `BCRYPT_SALT_ROUNDS` | `number` | `12` | Cost factor for password and secret hashing. |
| `MAX_LOGIN_ATTEMPTS` | `number` | `5` | Failed attempts before an account is locked. |
| `LOCKOUT_TIME_MS` | `number` | `900000` (15m) | Duration an account remains locked after reaching limit. |

---

## 5. Super Admin Bootstrap

| Variable | Type | Default | Description |
|---|---|---|---|
| `SUPER_ADMIN_NAME` | `string` | `Super Admin` | Initial super admin display name. |
| `SUPER_ADMIN_EMAIL` | `string` | `admin@younora.com` | Initial super admin email for database seeding. |
| `SUPER_ADMIN_PASSWORD` | `string` | `SuperAdmin@123456` | Initial password (must be rotated upon initial staging login). |

---

## 6. Media Asset Storage (VaisBucket & Cloudinary)

| Variable | Type | Description |
|---|---|---|
| `VAIS_BUCKET_API_KEY` | `string` | VaisBucket API authentication key (`X-API-Key`). |
| `VAIS_BUCKET_BASE_URL` | `string` | Base API endpoint (default: `https://apibucket.vais.co.in/api/v1/user`). |
| `VAIS_PRODUCTS_FOLDER_ID` | `string` | Optional folder ID in VaisBucket for product media assets. |
| `CLOUDINARY_CLOUD_NAME` | `string` | Cloudinary account name (legacy fallback). |
| `CLOUDINARY_API_KEY` | `string` | Cloudinary REST API key (legacy fallback). |
| `CLOUDINARY_API_SECRET` | `string` | Cloudinary secret used for signature verification (legacy fallback). |
| `UPLOAD_MAX_FILE_SIZE_BYTES` | `number` | Maximum single media upload size (default `5242880` bytes = 5MB). |

---

## 7. Razorpay Payments

| Variable | Type | Description |
|---|---|---|
| `RAZORPAY_KEY_ID` | `string` | Razorpay public key ID (`rzp_test_...` or `rzp_live_...`). |
| `RAZORPAY_KEY_SECRET` | `string` | Razorpay private API secret. |
| `RAZORPAY_WEBHOOK_SECRET` | `string` | Secret configured in Razorpay Webhooks dashboard for HMAC validation. |

---

## 8. Bigship Logistics

| Variable | Type | Description |
|---|---|---|
| `BIGSHIP_API_URL` | `string` | Base URL for Bigship API (default: `https://api.bigship.in`). |
| `BIGSHIP_USER_NAME` | `string` | Bigship client login username. |
| `BIGSHIP_PASSWORD` | `string` | Bigship client login password. |
| `BIGSHIP_WEBHOOK_SECRET` | `string` | Secret used for verifying delivery checkpoint webhooks. |

---

## 9. Mailer / SMTP

| Variable | Type | Default | Description |
|---|---|---|---|
| `SMTP_HOST` | `string` | `localhost` | Hostname of SMTP mail server (e.g. AWS SES, SendGrid, Postmark). |
| `SMTP_PORT` | `number` | `587` | Port for SMTP mail submission. |
| `SMTP_USER` | `string` | `""` | SMTP authentication username. |
| `SMTP_PASS` | `string` | `""` | SMTP authentication password. |
| `EMAIL_FROM` | `string` | `Younora Luxury Fashion <noreply@younora.com>` | Sender address header on outgoing system emails. |

