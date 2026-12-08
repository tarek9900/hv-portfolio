# syntax=docker/dockerfile:1

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/package-lock.json ./package-lock.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/data ./data
COPY --from=builder /app/scripts/garage-maintenance.mjs ./scripts/garage-maintenance.mjs

# Seed a new named volume; Docker preserves existing volume contents on redeploy.
COPY --from=builder /app/data/portfolio-items.json /data/portfolio-items.json
COPY --from=builder /app/public/uploads /data/uploads

# Runtime writable dirs
RUN mkdir -p /app/public/uploads /data/uploads && chown -R node:node /app /data
USER node
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 CMD node -e "fetch('http://127.0.0.1:3000/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

EXPOSE 3000
CMD ["npm", "run", "start", "--", "--port", "3000"]
