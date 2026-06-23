# Feature Flag Management System

## Overview
A multi-tenant feature flag system with:
- Super Admin frontend
- Organization Admin frontend
- End User frontend
- Node.js + Express backend
- PostgreSQL persistent storage

## Backend
Folder: `backend`

### Setup
1. Copy `.env.example` to `.env` and update values.
2. Install dependencies:
   `npm install`
3. Initialize DB schema:
   `npm run init-db`
4. Start server:
   `npm run dev`

### API Endpoints
- `POST /super-admin/login` - Super admin login with static credentials
- `GET /super-admin/organizations` - List all organizations
- `POST /super-admin/organizations` - Create a new organization
- `DELETE /super-admin/organizations/:id` - Delete an organization
- `POST /auth/admin/signup` - Organization admin signup for an existing organization
- `POST /auth/admin/login` - Organization admin login
- `POST /auth/admin/create-end-user` - Create an end user in the admin's organization
- `GET /auth/admin/users` - List end users in the admin's organization
- `DELETE /auth/admin/users/:id` - Delete an end user from the organization
- `GET /flags` - List feature flags for the admin's organization
- `POST /flags` - Create a feature flag
- `PUT /flags/:id` - Update a feature flag
- `DELETE /flags/:id` - Delete a feature flag
- `POST /auth/end-user/login` - End user login
- `POST /user/check-feature` - Check whether a feature is enabled for an organization

## Frontend
Three separate React apps under `frontend/superAdmin`, `frontend/admin`, and `frontend/user`.

### Install and run
For each app:
1. `cd frontend/<app>`
2. `npm install`
3. `npm start`

### Default ports
- Super Admin: `3000`
- Admin: `3001`
- User: `3002`

## Notes
- Super admin credentials are configured in `.env`
- Organization admin users sign up with an existing organization name
- Organization after login is responsible to create and manage End users and feature flags
- End users login and check feature state by organization name + feature key
