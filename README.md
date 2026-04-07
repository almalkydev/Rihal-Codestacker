<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://media.discordapp.net/attachments/858709542539493406/1483275170465579070/rihalcard.png?ex=69d65766&is=69d505e6&hm=903f33abce2fe00b014c94d8f79ab28c46fce69563f0dd280e41053e88942268&=&format=webp&quality=lossless" />
</div>

 # FlowCare API 

FlowCare is a backend API for branch-based queue and appointment booking. It is built for the Rihal Codestacker 2026 backend challenge.

## What This Project Does

- Customers can register, upload an ID image, view available slots, book appointments, cancel them, and reschedule them.
- Staff, branch managers, and admins can manage appointments based on their role.
- Admins can manage retention settings, run cleanup, and export audit logs as CSV.
- Public endpoints expose branches, services, available slots, and branch queue position.

## Tech Stack

- Next.js API routes
- TypeScript
- PostgreSQL
- Prisma ORM
- Basic Authentication
- Local file storage for uploads
- Docker and Docker Compose
- node-cron for scheduled cleanup

## Main Folders

- `app/api` API routes
- `lib` shared auth, Prisma, file, and utility helpers
- `modules/audit` audit log service
- `prisma/schema.prisma` database schema
- `prisma/seed.ts` seed import logic
- `prisma/seed-data.json` sample seed data
- `scripts/cleanup.ts` cleanup job
- `scripts/scheduler.ts` background scheduler
- `FlowCare-API.postman_collection.json` Postman collection

## Environment Variables

Copy `.env.example` to `.env`.

Example:

```env
DATABASE_URL="postgresql://flowcare:flowcare123@localhost:5432/flowcare?schema=public"
BASIC_AUTH_REALM="FlowCare"
FILE_UPLOAD_PATH="./uploads"
MAX_FILE_SIZE_MB=5
RETENTION_DAYS_DEFAULT=30
```

## Prerequisites

- Node.js 20+
- npm
- PostgreSQL 14+ if running locally
- Docker Desktop if running with containers

## Ways To Run The API Server

### 1. Run locally in development

Install packages:

```bash
npm install
```

Generate Prisma client:

```bash
npm run prisma:generate
```

Create the schema in the database:

```bash
npm run prisma:push
```

Seed data:

```bash
npm run seed
```

Start the API in dev mode:

```bash
npm run dev
```

Base URL:

```text
http://localhost:3000
```

### 2. Run locally in production mode

```bash
npm run build
npm run start
```

### 3. Run with Docker Compose

```bash
docker compose up --build
```

Run in detached mode:

```bash
docker compose up -d --build
```

Stop containers:

```bash
docker compose down
```

Remove containers and volumes:

```bash
docker compose down -v
```

Notes:

- The app container runs Prisma sync and seed on startup.
- If port `3000` is already used by another process, stop that process first before running Docker.

### 4. Run the background scheduler

Manual cleanup once:

```bash
npm run cleanup
```

Start the cron scheduler:

```bash
npm run scheduler
```

## Default Seed Users

- Admin: `admin@flowcare.om` / `Admin@123`
- Manager: `manager.muscat@flowcare.om` / `Manager@123`
- Staff: `staff1.muscat@flowcare.om` / `Staff@123`

## Authentication

Protected endpoints use Basic Authentication.

Header format:

```http
Authorization: Basic <base64(email:password)>
```

PowerShell example:

```powershell
$token = [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes("admin@flowcare.om:Admin@123"))
$headers = @{ Authorization = "Basic $token" }
```

Bash example:

```bash
TOKEN=$(printf "admin@flowcare.om:Admin@123" | base64)
```

## Every Way To Call The API Endpoints

### 1. Browser

Public `GET` endpoints can be opened directly in a browser:

- `http://localhost:3000/api/public/branches`
- `http://localhost:3000/api/public/branches/<branchId>/services`
- `http://localhost:3000/api/public/branches/<branchId>/slots`
- `http://localhost:3000/api/public/branches/<branchId>/queue`

### 2. PowerShell

Public example:

```powershell
Invoke-RestMethod -Uri "http://localhost:3000/api/public/branches" | ConvertTo-Json -Depth 5
```

Protected example:

```powershell
$token = [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes("admin@flowcare.om:Admin@123"))
$headers = @{ Authorization = "Basic $token" }
Invoke-RestMethod -Uri "http://localhost:3000/api/appointments" -Headers $headers | ConvertTo-Json -Depth 5
```

### 3. curl

Public example:

```bash
curl http://localhost:3000/api/public/branches
```

Protected example:

```bash
curl -H "Authorization: Basic $TOKEN" http://localhost:3000/api/appointments
```

Multipart upload example for customer registration:

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -F "email=test.user@flowcare.om" \
  -F "password=Test@1234" \
  -F "name=Test User" \
  -F "idImage=@./sample-id.jpg"
```

Multipart upload example for appointment booking with attachment:

```bash
curl -X POST http://localhost:3000/api/appointments \
  -H "Authorization: Basic $TOKEN" \
  -F "slotId=<slotId>" \
  -F "notes=Need support documents reviewed" \
  -F "attachment=@./attachment.pdf"
```

### 4. Postman

Import [FlowCare-API.postman_collection.json](FlowCare-API.postman_collection.json).

Set these collection variables:

- `baseUrl` = `http://localhost:3000`
- `adminAuth` = base64 value for `admin@flowcare.om:Admin@123`
- `branchId`, `serviceTypeId`, `slotId`, `customerId`, `appointmentId`, `staffId` after fetching data from earlier requests

### 5. Docker-hosted API calls

If the app is running through Docker Compose, you still call it the same way from your machine:

```text
http://localhost:3000
```

## API Endpoints

### Public

- `GET /api/public/branches`
- `GET /api/public/branches/:branchId/services`
- `GET /api/public/branches/:branchId/slots`
- `GET /api/public/branches/:branchId/queue`

### Authentication

- `POST /api/auth/register`
- `POST /api/auth/login`

### Appointments

- `GET /api/appointments`
- `POST /api/appointments`
- `GET /api/appointments/:id`
- `GET /api/appointments/:id/attachment`
- `POST /api/appointments/:id/cancel`
- `POST /api/appointments/:id/reschedule`
- `PATCH /api/appointments/:id/status`

### Slots

- `GET /api/slots`
- `POST /api/slots`
- `PATCH /api/slots/:id`
- `DELETE /api/slots/:id`

### Customers

- `GET /api/customers`
- `GET /api/customers/:id`
- `GET /api/customers/:id/id-image`

### Staff

- `GET /api/staff`
- `POST /api/staff/:id/assign`
- `DELETE /api/staff/:id/assign`

### Audit Logs

- `GET /api/audit-logs`
- `GET /api/audit-logs/export`

### Admin

- `GET /api/admin/retention`
- `PATCH /api/admin/retention`
- `POST /api/admin/cleanup`

## Testing Commands

### Quick health checks

Public branches:

```bash
curl http://localhost:3000/api/public/branches
```

Public queue:

```bash
curl http://localhost:3000/api/public/branches/<branchId>/queue
```

Appointments list with auth:

```bash
curl -H "Authorization: Basic $TOKEN" http://localhost:3000/api/appointments
```

Admin retention settings:

```bash
curl -H "Authorization: Basic $TOKEN" http://localhost:3000/api/admin/retention
```

### PowerShell test commands

```powershell
Invoke-RestMethod -Uri "http://localhost:3000/api/public/branches" | ConvertTo-Json -Depth 5
Invoke-RestMethod -Uri "http://localhost:3000/api/appointments" -Headers $headers | ConvertTo-Json -Depth 5
Invoke-RestMethod -Uri "http://localhost:3000/api/admin/retention" -Headers $headers | ConvertTo-Json -Depth 5
```

### Quality checks

```bash
npm run lint
npm run build
```

## File Storage Rules In This Project

- Customer registration requires an ID image.
- Appointment booking supports an optional attachment.
- Files are stored on the local filesystem.
- Customer ID retrieval is admin-only.
- Appointment attachments can be viewed by the appointment owner or privileged staff.

## Soft Delete And Cleanup

- Slots use soft delete through `deletedAt`.
- Soft-deleted slots are hidden from normal listings.
- Admins can include deleted slots in listing queries.
- Retention days are stored in the database.
- Cleanup can be done manually through `POST /api/admin/cleanup`.
- Cleanup can also run automatically through `npm run scheduler`.

## Challenge Checklist

### Core backend requirements
here what is done through this challenge
- [x] PostgreSQL is used.
- [x] Git repository exists.
- [x] Basic Authentication is implemented.
- [x] Default admin user is seeded.
- [x] Role-based authorization is implemented for admin, branch manager, staff, and customer.
- [x] Required entities are modeled: Branch, ServiceType, Slot, Staff, Customer, Appointment, AuditLog.
- [x] Public branch, service, and slot listing endpoints exist.
- [x] Queue position endpoint exists.
- [x] Customer registration exists and requires ID image upload.
- [x] Customer login via Basic Auth exists.
- [x] Appointment booking exists.
- [x] Appointment cancel exists.
- [x] Appointment reschedule exists.
- [x] Appointment status update exists.
- [x] Staff listing and staff assignment endpoints exist.
- [x] Customer listing and customer detail endpoints exist.
- [x] Customer ID image retrieval endpoint exists.
- [x] Appointment attachment retrieval endpoint exists.
- [x] Soft delete for slots is implemented.
- [x] Retention period configuration exists.
- [x] Cleanup endpoint exists.
- [x] Audit logging is implemented for sensitive actions.
- [x] Audit log CSV export exists.
- [x] Seed import is idempotent.
- [x] Dockerfile and docker-compose are included.


### Bonus items completed

- [x] Pagination is implemented on listing endpoints.
- [x] Search support is implemented on listing endpoints.
- [x] Queue position logic is implemented.
- [x] Booking rate limiting is implemented.
- [x] Reschedule rate limiting is implemented.
- [x] Background cleanup scheduler exists.


## Honest Status

I have implemented most of the backend and the API is already working.
The only remaining technical requirement from the challenge is adding Prisma migration files.

## Troubleshooting

- If Docker fails on port `3000`, stop any local Node.js process already using that port.
- If protected endpoints return `500`, check the database connection and whether PostgreSQL is running.
- If auth requests return `401`, verify the Basic Auth header and credentials.
- If local Prisma commands fail on `localhost:5432`, verify you are pointing at the intended PostgreSQL instance.

