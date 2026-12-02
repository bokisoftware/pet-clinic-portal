FROM nginx:alpine
ENV LISTEN_PORT=80 DNS_RESOLVER=127.0.0.11 INTERNAL_TOOLS=on \
    WEB_UPSTREAM=web WEB_PORT=80 \
    PORTAL_UPSTREAM=api PORTAL_PORT=3000 \
    BILLING_UPSTREAM=billing BILLING_PORT=8080 \
    CAMPAIGNS_UPSTREAM=campaigns CAMPAIGNS_PORT=8080 \
    INSIGHTS_UPSTREAM=insights INSIGHTS_PORT=8000 \
    DOCUMENTS_UPSTREAM=documents DOCUMENTS_PORT=8000 \
    MAILPIT_UPSTREAM=mailpit MAILPIT_PORT=8025 \
    UMAMI_UPSTREAM=umami UMAMI_PORT=3000 \
    GLITCHTIP_UPSTREAM=glitchtip GLITCHTIP_PORT=8000
COPY gateway.conf /etc/nginx/templates/default.conf.template
COPY openapi.json /usr/share/nginx/contract/openapi.json
EXPOSE 80
HEALTHCHECK --interval=5s --timeout=3s --retries=20 CMD wget -qO- http://127.0.0.1:${LISTEN_PORT}/healthz || exit 1
