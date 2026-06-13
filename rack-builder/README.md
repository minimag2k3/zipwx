# Rack Builder

A homelab rack layout planner. Rack Builder lets you place rack-mounted gear —
servers, switches, UPS units, and more — into a virtual 19" rack, track how
many rack units (U) each category of gear consumes, and log which
containers/services are running on each device.

## Features

- Lay out gear in a configurable rack (12U, 16U, 24U, 27U, or 42U)
- Categorize devices as Compute, Storage, Network, Power, or Other, each with
  its own color and icon
- Visualize total used/free U and a per-category usage bar
- Add, edit, resize, and remove devices, with automatic free-slot placement
- Track the containers/services running on each device, with optional notes
- State persists in the browser via `localStorage`, so your rack layout is
  saved between visits

## Tech stack

- [React](https://react.dev/)
- [Vite](https://vite.dev/)
- [Tailwind CSS](https://tailwindcss.com/)
- [lucide-react](https://lucide.dev/) for icons

## Getting started

```bash
npm install
npm run dev
```

Then open the printed local URL in your browser.

## Build

```bash
npm run build
```
