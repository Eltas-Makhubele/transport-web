# Transport Web

A mobile-friendly React app for the drivers of my school and holiday transport business. It talks to the [Transport API](https://github.com/Eltas-Makhubele/transport-api).

## What it does

- Driver login (JWT), with a role check so only drivers see this screen
- Today's runs for the signed-in driver
- A run screen with the children in stop order: **Picked up**, **No show** and **Dropped off** buttons, plus a "Received by" field for crèche children on afternoon runs
- Server rule messages are shown on screen, for example when a run can't be completed because a child is still on board
- Children reported absent by a parent are marked and need no action

## Tech stack

React, Vite, plain CSS. No UI library.

## Running it locally

1. Start the Transport API on `http://localhost:8081`.
2. Install and start the app:
   ```
   npm install
   npm run dev
   ```
3. Open `http://localhost:5173`. In development, Vite proxies `/api` requests to the API (see `vite.config.js`), so no CORS setup is needed.

## Roadmap

- Parent screen: see my children and report an absence
- Admin screen
- Production deployment settings