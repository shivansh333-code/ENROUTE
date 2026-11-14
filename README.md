# ENROUTE — MERN Project

This version preserves the **original ENROUTE frontend design and sections** from the supplied project. The original TypeScript/TSX source has been converted to JavaScript/JSX; the visual layout and interactions have not been intentionally redesigned.

```text
ENROUTE/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── data/
│   │   ├── types/       # converted to JavaScript data/constants
│   │   ├── views/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── package.json
│   └── vite.config.js
└── backend/
    ├── config/
    ├── controllers/
    ├── models/
    ├── routes/
    ├── middleware/
    ├── server.js
    └── .env.example
```

## Run frontend
Open a terminal in `ENROUTE/frontend` and run:

```bash
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally http://localhost:5173).

## Run backend starter
Open a second terminal in `ENROUTE/backend`:

1. Copy `.env.example` to `.env` and add your MongoDB connection string.
2. Run:

```bash
npm install
npm run dev
```

The backend is only a starter API with MongoDB connection. Authentication, trip APIs, database models and frontend API integration are still to be implemented.
