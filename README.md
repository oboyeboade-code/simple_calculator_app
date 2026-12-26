# SimpleCalculator

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A lightweight calculator with a vanilla JavaScript frontend and Express.js backend. Works fully offline by default, with optional cloud sync to persist calculation history across devices.

## Features

**Core Calculator**

- Standard arithmetic operations with sequential expression evaluation
- Responsive, keyboard-accessible interface
- Local calculation history with delete and reset controls
- Input validation and comprehensive error handling

**Optional Cloud Sync**

- Session-based authentication using username and sync key
- Persist history to the cloud and access it from any device
- Clear synced history and revoke active sessions on demand

## Tech Stack

| Area             | Technologies                                          |
| ---------------- | ----------------------------------------------------- |
| **Frontend**     | HTML5, CSS3, Vanilla JavaScript                       |
| **Backend**      | Node.js, Express.js, SQLite, Drizzle ORM              |
| **Security**     | bcrypt-ts, CORS, dotenv                               |
| **Architecture** | Layered: `Routes → Controllers → Services → Database` |

## Project Structure

```text
simpleCalculator/
├── frontend/
│   ├── assets/
│   ├── css/
│   ├── js/
│   ├── history/
│   └── index.html
├── backend/
│   ├── src/
│   ├── drizzle.config.js
│   ├── package.json
│   └── sqlite.db
└── README.md
```

## Backend notes

- **Migrations** run automatically on start. `0001_history_client_id` gives each saved calculation an ID so re-uploads don't create copies. Existing rows get `legacy-<id>`.
- **Sync keys**: new accounts need a key of at least 8 characters. Keys are hashed with SHA-256 then bcrypt, so the whole key counts. Older accounts are upgraded the next time they sign in.
- **Sign-in limits**: 30 attempts per IP address and 10 wrong keys per username, each per 15 minutes. Blocked requests get `429` with a `Retry-After` header. Counts are kept in memory and reset when the server restarts.
- **Behind a proxy**: on Railway the server trusts one proxy hop so limits apply per visitor. Elsewhere, set `TRUST_PROXY` (for example `1`) if the app sits behind a proxy.
- **Request limits**: usernames up to 64 characters, sync keys up to 256, expressions and results up to 64, up to 500 history items per sign-in, 100 KB per request. Bad requests get `400` with an `error` message.
