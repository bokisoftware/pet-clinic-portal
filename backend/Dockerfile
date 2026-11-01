# syntax=docker/dockerfile:1.7

FROM node:24-alpine AS base
RUN npm install -g pnpm@10.18.0 && npm cache clean --force
WORKDIR /app
RUN chown node:node /app
USER node
ENV PNPM_HOME=/home/node/.local/share/pnpm

FROM base AS deps
COPY --chown=node:node package.json pnpm-lock.yaml ./
RUN --mount=type=cache,target=/pnpm-store,uid=1000,gid=1000 \
    pnpm install --frozen-lockfile --store-dir /pnpm-store

FROM deps AS dev
COPY --chown=node:node tsconfig.json tsconfig.build.json vitest.config.ts vitest.int.config.ts \
     drizzle.config.ts eslint.config.js .prettierrc .prettierignore .dependency-cruiser.cjs ./
ENV NODE_ENV=development
EXPOSE 3000 9229
CMD ["pnpm", "dev"]

FROM deps AS build
COPY --chown=node:node tsconfig.json tsconfig.build.json ./
COPY --chown=node:node src ./src
RUN pnpm build

FROM base AS prod-deps
COPY --chown=node:node package.json pnpm-lock.yaml ./
RUN --mount=type=cache,target=/pnpm-store,uid=1000,gid=1000 \
    pnpm install --prod --frozen-lockfile --store-dir /pnpm-store

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build --chown=node:node /app/package.json ./package.json
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/src/domain/migrations ./dist/domain/migrations
COPY --from=build --chown=node:node /app/src/domain/seed/manifest.json ./dist/domain/seed/manifest.json
COPY --from=build --chown=node:node /app/src/domain/seed/generated.json ./dist/domain/seed/generated.json
COPY --from=build --chown=node:node /app/src/domain/seed/medications.json ./dist/domain/seed/medications.json
COPY --from=build --chown=node:node /app/src/domain/seed/assets ./dist/domain/seed/assets
COPY --from=build --chown=node:node /app/src/common/ai/prompts ./dist/common/ai/prompts
USER node
EXPOSE 3000
HEALTHCHECK --interval=5s --timeout=3s --retries=20 CMD wget -qO- http://127.0.0.1:3000/health || exit 1
CMD ["node", "--import", "./dist/telemetry.js", "dist/server.js"]
