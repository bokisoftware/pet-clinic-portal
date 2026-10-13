# syntax=docker/dockerfile:1.7
# Playwright image pinned to the same version as @playwright/test in package.json.
# Runs as the image's `ubuntu` user (uid 1000) so files written to the bind-mounted report/ stay host-owned.
# Browsers live in /ms-playwright (world-readable), so any user can drive them.
FROM mcr.microsoft.com/playwright:v1.64.0-noble
RUN npm install -g pnpm@10.18.0 && npm cache clean --force
WORKDIR /app
RUN chown ubuntu:ubuntu /app
USER ubuntu
COPY --chown=ubuntu:ubuntu package.json pnpm-lock.yaml ./
RUN --mount=type=cache,target=/pnpm-store,uid=1000,gid=1000 \
    pnpm install --frozen-lockfile --store-dir /pnpm-store
COPY --chown=ubuntu:ubuntu playwright.config.ts tsconfig.json eslint.config.js .prettierrc .prettierignore ./
CMD ["pnpm", "playwright", "test"]
