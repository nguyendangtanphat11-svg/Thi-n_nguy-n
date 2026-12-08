import cors from "cors";

import express from "express";

import {
  corsOptions,
} from "./config/cors.js";

import {
  API_PREFIX,
  API_V1_PREFIX,
} from "./constants/api.js";

import {
  securityHeaders,
} from "./middlewares/security-headers.js";

import {
  errorHandler,
} from "./middlewares/error-handler.js";

import {
  notFound,
} from "./middlewares/not-found.js";

import {
  apiV1Router,
} from "./routes/api-v1.routes.js";

import {
  healthRouter,
} from "./routes/health.routes.js";

// ==================================================
// CREATE EXPRESS APPLICATION
// ==================================================

export const app = express();

// ==================================================
// APPLICATION SECURITY
// ==================================================

// Hide Express identification header.

app.disable(
  "x-powered-by",
);

// Do not trust proxy headers by default.
// Server startup may apply explicitly trusted IPs.

app.set(
  "trust proxy",

  false,
);

// ==================================================
// GLOBAL SECURITY MIDDLEWARE
// ==================================================

app.use(
  securityHeaders,
);

// ==================================================
// CORS MIDDLEWARE
// ==================================================

app.use(
  cors(corsOptions),
);

// ==================================================
// HEALTH ROUTER
// ==================================================

app.use(
  API_PREFIX,

  healthRouter,
);

// ==================================================
// API V1 ROUTER
// ==================================================

app.use(
  API_V1_PREFIX,

  apiV1Router,
);

// ==================================================
// NOT FOUND HANDLER
// ==================================================

app.use(
  notFound,
);

// ==================================================
// GLOBAL ERROR HANDLER
// ==================================================

app.use(
  errorHandler,
);