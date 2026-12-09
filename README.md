# Henkel HDP Admin (React + TypeScript)

```bash
npm install
npm run dev
```
Demo login (local mode only): `admin@hdp-me.com` / `Admin@123`

## How it is organised
| File | Purpose |
|---|---|
| `src/modules.ts` | Every screen from the PDF: columns, form fields, validation flags. Edit here to change list/create/edit/view together. |
| `src/api/index.ts` | The only data layer. Local JSON/localStorage now; real REST API when `VITE_API_URL` is set. |
| `src/data/seed.json` | Temporary sample data. Delete when the API is live. |
| `src/auth.tsx` | Session, protected routes, auto-logout on expiry or HTTP 401. |
| `src/pages.tsx` | Login, Dashboard, List, Create/Edit, View. |
| `src/ui.tsx` | Field inputs, rich-text editor, toasts, HTML sanitiser. |

## Switching to the Python API
1. Copy `.env.example` to `.env` and set `VITE_API_URL=https://your-api`.
2. Backend contract (module key = URL, e.g. `/products`):
   - `POST /auth/login` → `{access_token, expires_in, user:{email,name,role}}`
   - `GET /{module}?page=&size=&q=` → `{rows:[...], total}` · `GET/PUT/DELETE /{module}/{id}` · `POST /{module}`
   - `GET /dashboard/analytics?from=&to=` → `{usage, byCountry, appUsers, registered}`
   - Return 401 for expired tokens; the UI logs out automatically.
3. Files are sent as base64 strings today. Move to multipart upload and return URLs.

## Known limits
Demo credentials are not security; real authentication must be enforced by the backend (prefer httpOnly cookies). Gallery appears in the PDF sidebar but has no screen in the PDF, so it is not built. Direct Mailer saves the form only; sending needs the mail API.
