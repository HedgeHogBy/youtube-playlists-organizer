# syntax=docker/dockerfile:1
FROM node:24-slim AS base
WORKDIR /app

# 1. Install workspace dependencies & build Next.js standalone bundle
FROM base AS builder
ARG BACKEND_INTERNAL_URL=http://localhost:3001
ARG NEXT_PUBLIC_USE_MOCK_DATA=false
ENV BACKEND_INTERNAL_URL=${BACKEND_INTERNAL_URL}
ENV NEXT_PUBLIC_USE_MOCK_DATA=${NEXT_PUBLIC_USE_MOCK_DATA}
ENV NEXT_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
COPY front-end/package.json ./front-end/package.json
COPY back-end/package.json ./back-end/package.json

RUN npm ci --ignore-scripts

COPY front-end ./front-end
RUN npm run build -w front-end

# 2. Minimal production runner
FROM base AS runner
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=8080
ENV HOSTNAME=0.0.0.0

WORKDIR /app

RUN mkdir -p /app/front-end/public
COPY --from=builder --chown=node:node /app/front-end/.next/standalone ./
COPY --from=builder --chown=node:node /app/front-end/.next/static ./front-end/.next/static

USER node
EXPOSE 8080

CMD ["node", "front-end/server.js"]
