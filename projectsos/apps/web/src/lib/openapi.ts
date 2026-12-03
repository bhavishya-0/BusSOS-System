export const OPENAPI_SPEC = {
  openapi: "3.0.3",
  info: {
    title: "BusSOS Safety & Emergency Operations API",
    version: "1.0.0",
    description:
      "REST API for BusSOS connectivity-resilient public transport emergency reporting, offline synchronization with idempotency, fleet/route management, control room dispatch, and analytics.",
  },
  servers: [{ url: "/api", description: "Next.js App Router API (Vercel-ready)" }],
  components: {
    securitySchemes: {
      cookieAuth: { type: "apiKey", in: "cookie", name: "bussos_session" },
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
  },
  paths: {
    "/health": {
      get: { summary: "Service and database health check", responses: { "200": { description: "Healthy" } } },
    },
    "/auth/register": {
      post: { summary: "Register a new passenger or driver account", responses: { "201": { description: "Created" } } },
    },
    "/auth/login": {
      post: { summary: "Authenticate with email and password", responses: { "200": { description: "Authenticated" } } },
    },
    "/auth/demo-login": {
      post: { summary: "One-click demo account authentication (Demo Mode only)", responses: { "200": { description: "Authenticated as demo role" } } },
    },
    "/auth/logout": {
      post: { summary: "Clear authentication session cookie", responses: { "200": { description: "Logged out" } } },
    },
    "/auth/me": {
      get: { summary: "Return current authenticated user profile & preferences", responses: { "200": { description: "Current user" } } },
      patch: { summary: "Update current user profile and privacy/notification settings", responses: { "200": { description: "Updated" } } },
    },
    "/incidents": {
      get: { summary: "List incidents (scoped by RBAC role, searchable & paginated)", responses: { "200": { description: "Incident list" } } },
      post: { summary: "Submit SOS or safety incident (idempotent via idempotencyKey)", responses: { "201": { description: "Created" }, "200": { description: "Idempotent duplicate replay" } } },
    },
    "/incidents/{id}": {
      get: { summary: "Get incident details, timeline, attachments, and assignments", responses: { "200": { description: "Incident detail" } } },
      patch: { summary: "Operator/Admin actions: ACKNOWLEDGE, ASSIGN, ESCALATE, RESOLVE, CLOSE, ADD_NOTE", responses: { "200": { description: "Updated" } } },
    },
    "/sync/incidents": {
      post: { summary: "Batch synchronize queued offline incidents from IndexedDB with idempotency", responses: { "200": { description: "Batch sync results" } } },
    },
    "/buses": {
      get: { summary: "List fleet buses and live coordinates", responses: { "200": { description: "Bus fleet" } } },
      post: { summary: "Create a new bus (Admin)", responses: { "201": { description: "Created" } } },
    },
    "/buses/{id}": {
      patch: { summary: "Update bus operational status or GPS telemetry (Driver/Operator/Admin)", responses: { "200": { description: "Updated" } } },
      delete: { summary: "Delete bus (Admin)", responses: { "200": { description: "Deleted" } } },
    },
    "/routes": {
      get: { summary: "List transit routes and stops with dead-zone risk profiles", responses: { "200": { description: "Routes" } } },
      post: { summary: "Create a new transit route (Admin)", responses: { "201": { description: "Created" } } },
    },
    "/stops": {
      post: { summary: "Add a stop to a route (Admin)", responses: { "201": { description: "Created" } } },
      delete: { summary: "Delete a route stop (Admin)", responses: { "200": { description: "Deleted" } } },
    },
    "/notifications": {
      get: { summary: "Get user notifications and unread count", responses: { "200": { description: "Notifications" } } },
      patch: { summary: "Mark notifications as read", responses: { "200": { description: "Updated" } } },
    },
    "/analytics": {
      get: { summary: "Aggregated safety, response-time, route-hotspot, and sync-resilience metrics", responses: { "200": { description: "Analytics" } } },
    },
    "/diagnostics": {
      get: { summary: "Connectivity resilience & offline sync history diagnostics", responses: { "200": { description: "Diagnostics" } } },
    },
    "/users": {
      get: { summary: "List users and roles (Admin)", responses: { "200": { description: "Users" } } },
      patch: { summary: "Update user role or active status (Admin)", responses: { "200": { description: "Updated" } } },
    },
    "/audit-logs": {
      get: { summary: "Read security and operational audit trail (Operator/Admin)", responses: { "200": { description: "Audit logs" } } },
    },
    "/emergency-contacts": {
      get: { summary: "List passenger emergency contacts", responses: { "200": { description: "Contacts" } } },
      post: { summary: "Add emergency contact", responses: { "201": { description: "Created" } } },
      delete: { summary: "Delete emergency contact", responses: { "200": { description: "Deleted" } } },
    },
    "/events": {
      get: { summary: "Server-Sent Events stream for real-time updates (Vercel compatible)", responses: { "200": { description: "SSE stream" } } },
    },
  },
};
