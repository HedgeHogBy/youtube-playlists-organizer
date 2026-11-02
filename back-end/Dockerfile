FROM node:24-slim AS base
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# 1. Install all workspace dependencies & build NestJS + Prisma client
FROM base AS builder
COPY package.json package-lock.json ./
COPY back-end/package.json ./back-end/package.json
COPY front-end/package.json ./front-end/package.json

RUN npm ci --ignore-scripts

COPY back-end ./back-end
RUN npm run db:generate -w back-end && npm run build -w back-end
RUN cp back-end/src/llm-config.json back-end/dist/src/llm-config.json
RUN npm prune --omit=dev -w back-end

# 2. Production runtime image (also reused by the ypo-db-migrate Cloud Run Job)
FROM base AS runner
ENV NODE_ENV=production
ENV PORT=8080

WORKDIR /app/back-end

COPY --from=builder --chown=node:node /app/package.json /app/package-lock.json /app/
COPY --from=builder --chown=node:node /app/node_modules /app/node_modules
COPY --from=builder --chown=node:node /app/back-end/package.json ./package.json
COPY --from=builder --chown=node:node /app/back-end/prisma.config.ts ./prisma.config.ts
COPY --from=builder --chown=node:node /app/back-end/prisma ./prisma
COPY --from=builder --chown=node:node /app/back-end/dist ./dist

USER node
EXPOSE 8080

CMD ["node", "dist/src/main.js"]
