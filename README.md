# JV Tool frontend

Frontend for the Impact Driver x Uptonville JV Tool. It talks to the Impact Driver backend: the shared sign in (`/auth/login`, `/auth/register`) and the JV module (`/jv/*`). Backend docs: `../impact-driver-backend/jv/README.md`.

This is **Next.js 16 with Cache Components**. Its conventions differ from earlier versions, so read `node_modules/next/dist/docs/` before changing routing or data code (see `AGENTS.md`).

## Run it

```bash
cp .env.local.example .env.local   # then set NEXT_PUBLIC_API_URL
npm install
npm run dev                        # http://localhost:3000
```

| Variable | Meaning |
|---|---|
| `NEXT_PUBLIC_API_URL` | Backend base URL including `/api/v1`, for example `http://localhost:3333/api/v1` |
| `NEXT_PUBLIC_CORE_APP_URL` | Optional. The Impact Driver site. When set, the "Forgot password" link points to its `/forgot-password` |

## What exists

| Route | Purpose |
|---|---|
| `/login` | Sign in. Supports `?redirect=/path` (same-site paths only) and "keep me signed in" |
| `/register` | Choose Operator or Uptonville/Impact Driver team, then three steps, then confirmation |
| `/dashboard` | Where sign in lands. Account, project counts and status, recent projects. An account with no role sees the access request form here |
| `/dashboard/projects` | Project list with a status filter |
| `/dashboard/reports` | Co-signed reports (client executives only) |
| `/dashboard/access` | Manage access: requests, invitations, clients, roles (JV administrators only) |

All `/dashboard` screens share one frame, copied from the Impact Driver user dashboard: collapsible navy menu (shows only what the account can use), white header with the account menu and, for administrators, a count of access requests waiting. `/`, `/workspace` and `/admin/access` redirect here. Not built yet: creating projects, opening a report, review and scoring screens.

## How access works

Creating an account makes a core Impact Driver user. **JV roles are separate** and are assigned by a JV administrator (a row in `jv.user_roles`). A signed-in user with no role sees "Your access is pending". There is no admin screen for roles yet, and no access-request endpoint: the account type chosen at registration is saved in the user's profile bio ("Requested JV Tool access: ...") so an administrator can see what was asked for.

The session token is kept in `localStorage` when "keep me signed in" is ticked and in `sessionStorage` otherwise. Pages check the session in the browser; the backend enforces every permission.

## Design

Layout, artwork, colours and flow follow the Impact Driver sign in and sign up screens. Tokens (the product palette and Poppins) are in `app/globals.css`. Controls are 44px high with 16px text, and there are no gradients, blur effects or arbitrary Tailwind values. The brand panel uses the product's own pattern artwork under a solid overlay.

## Checks

```bash
npx tsc --noEmit && npx eslint . && npx next build
```
