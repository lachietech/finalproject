# FinalProject

This is a project made for IFB103 at QUT and is designed to be run on a Raspberry PI.

## Table of Contents

* [Tech Stack](#tech-stack)
* [Quick Start](#quick-start)
* [Environment Variables](#environment-variables)
* [Common Scripts](#common-scripts)

## Tech Stack

**Frontend:** HTML, CSS, JavaScript
**Backend:** Node.js, Express.js, JavaScript
**Databasing:** MongoDB

## Quick Start

### 1) Clone

```bash
git clone https://github.com/lachietech/finalproject.git
cd finalproject
```

### 2) Install deps

```bash
npm install
```

### 3) Configure env

Create `.env` files (see [Environment Variables](#environment-variables)).

### 4) Run locally

```bash
cd backend
npm run dev   # or: npm start
```

## Environment Variables

Create `.env`:

```
PASS=
MONGO_URI=
SECRET_KEY=
```

## Common Scripts

* `npm start` — start server
* `npm run dev` — start server with auto-reload (e.g., nodemon)
* `npm test` — run tests (if configured)
* `npm run lint` — lint code (if configured)


