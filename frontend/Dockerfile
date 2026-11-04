# syntax=docker/dockerfile:1.7

FROM node:24-alpine AS deps
RUN npm install -g pnpm@10.18.0 && npm cache clean --force
WORKDIR /app
RUN chown node:node /app
USER node
COPY --chown=node:node package.json pnpm-lock.yaml ./
RUN --mount=type=cache,target=/pnpm-store,uid=1000,gid=1000 \
    pnpm install --frozen-lockfile --store-dir /pnpm-store

FROM deps AS dev
COPY --chown=node:node index.html vite.config.ts tsconfig.json tsconfig.app.json tsconfig.node.json \
     eslint.config.js .stylelintrc.json .prettierrc .prettierignore openapi-ts.config.ts ./
EXPOSE 5173
CMD ["pnpm", "dev", "--host", "0.0.0.0"]

FROM deps AS build
COPY --chown=node:node index.html vite.config.ts tsconfig.json tsconfig.app.json tsconfig.node.json ./
COPY --chown=node:node src ./src
COPY --chown=node:node public ./public
ARG VITE_SENTRY_DSN=""
RUN pnpm build

FROM nginx:alpine AS runtime
ENV API_UPSTREAM=api BILLING_UPSTREAM=billing CAMPAIGNS_UPSTREAM=campaigns CAMPAIGNS_PORT=8080 INSIGHTS_UPSTREAM=insights DOCUMENTS_UPSTREAM=documents DOCUMENTS_PORT=8000 DNS_RESOLVER=127.0.0.11
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/templates/default.conf.template
EXPOSE 80
HEALTHCHECK --interval=5s --timeout=3s --retries=20 CMD wget -qO- http://127.0.0.1/ || exit 1
