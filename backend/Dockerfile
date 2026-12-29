# ── Stage 1: Build & Install Dependencies ──────────────────
FROM node:20-alpine AS builder

WORKDIR /app

# Copy dependency manifests first (for better layer caching)
COPY package.json package-lock.json ./

# Install production dependencies only
RUN npm ci --omit=dev

# ── Stage 2: Production Image ──────────────────────────────
FROM node:20-alpine

LABEL maintainer="MTALK Team"
LABEL description="Mouth-Talk backend API server"

WORKDIR /app

# Create a non-root user for security
RUN addgroup -S mtalk && adduser -S mtalk -G mtalk

# Copy installed node_modules from builder stage
COPY --from=builder /app/node_modules ./node_modules

# Copy package manifests
COPY package.json package-lock.json ./

# Copy backend source code
COPY backend/ ./backend/

# Copy frontend (served as static files by Express)
COPY frontend/ ./frontend/

# Copy root server.js (Render entry point that requires backend/server.js)
COPY server.js ./

# Copy env example for reference (actual .env is injected at runtime)
COPY .env.example ./

# Set ownership to non-root user
RUN chown -R mtalk:mtalk /app

USER mtalk

# ── Runtime Configuration ──────────────────────────────────
# Default port (override via .env or docker run -e PORT=xxxx)
ENV NODE_ENV=production
ENV PORT=5000

EXPOSE 5000

# Health check — hits the /health endpoint every 30s
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://localhost:5000/health || exit 1

# Start the server
CMD ["node", "backend/server.js"]
