# syntax=docker/dockerfile:1.7
# One Dockerfile, four stages (section 21). Select with `target:`.
# The non-root user is the image's `node` user (uid 1000), which matches the usual host uid so
# files written into bind mounts (migrations, openapi.json) stay host-owned.

# ---- base: node + pnpm, non-root user ----------------------------------------
FROM node:24-alpine AS base
# pnpm is installed with npm instead of corepack: corepack is deprecated in Node 24 and its
# signature-key rotation has broken old images before. The version matches `packageManager`.
RUN npm install -g pnpm@10.18.0 && npm cache clean --force
WORKDIR /app
RUN chown node:node /app
USER node
ENV PNPM_HOME=/home/node/.local/share/pnpm

# ---- deps: install with the committed lockfile --------------------------------
FROM base AS deps
COPY --chown=node:node package.json pnpm-lock.yaml ./
RUN --mount=type=cache,target=/pnpm-store,uid=1000,gid=1000 \
    pnpm install --frozen-lockfile --store-dir /pnpm-store

# ---- dev: source is bind-mounted, watch mode with the inspector ----------------
FROM deps AS dev
COPY --chown=node:node tsconfig.json tsconfig.build.json vitest.config.ts vitest.int.config.ts \
     drizzle.config.ts eslint.config.js .prettierrc .prettierignore .dependency-cruiser.cjs ./
ENV NODE_ENV=development
EXPOSE 3000 9229
CMD ["pnpm", "dev"]

# ---- build: compile ----------------------------------------------------------------
FROM deps AS build
COPY --chown=node:node tsconfig.json tsconfig.build.json ./
COPY --chown=node:node src ./src
RUN pnpm build

# ---- prod-deps: production dependencies only (pnpm prune needs a TTY, a clean install does not)
FROM base AS prod-deps
COPY --chown=node:node package.json pnpm-lock.yaml ./
RUN --mount=type=cache,target=/pnpm-store,uid=1000,gid=1000 \
    pnpm install --prod --frozen-lockfile --store-dir /pnpm-store

# ---- runtime: dist + prod node_modules + non-TS assets -------------------------
FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build --chown=node:node /app/package.json ./package.json
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/src/domain/migrations ./dist/domain/migrations
COPY --from=build --chown=node:node /app/src/domain/seed/manifest.json ./dist/domain/seed/manifest.json
COPY --from=build --chown=node:node /app/src/domain/seed/assets ./dist/domain/seed/assets
COPY --from=build --chown=node:node /app/src/common/ai/prompts ./dist/common/ai/prompts
USER node
EXPOSE 3000
HEALTHCHECK --interval=5s --timeout=3s --retries=20 CMD wget -qO- http://127.0.0.1:3000/health || exit 1
CMD ["node", "dist/server.js"]
