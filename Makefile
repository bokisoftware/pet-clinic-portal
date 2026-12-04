SHELL := /bin/bash
.DEFAULT_GOAL := help

export UID := $(shell id -u)
export GID := $(shell id -g)
export COMPOSE_IGNORE_ORPHANS := 1

-include .env
export

AI_COMPOSE   := $(if $(filter openrouter,$(AI)),-f compose/openrouter.yml,)
AI_SERVICES  := $(if $(filter openrouter,$(AI)),,llm embed rerank)
DEMO_COMPOSE := $(if $(filter 1 true,$(DEMO)),-f compose/demo.yml,)
TELEMETRY_COMPOSE := $(if $(filter 1 true,$(TELEMETRY)),-f compose/telemetry.yml,)
ERRORS_COMPOSE := $(if $(filter 1 true,$(ERRORS)),-f compose/errors.yml,)
ANALYTICS_COMPOSE := $(if $(filter 1 true,$(ANALYTICS)),-f compose/analytics.yml,)
PUBLIC_COMPOSE := $(if $(filter 1 true,$(PUBLIC)),-f compose/public.yml,)
LOCAL_COMPOSE := $(if $(wildcard compose/local.yml),-f compose/local.yml,)
LOCAL_SERVICES := $(if $(LOCAL_COMPOSE),$(shell docker compose -f compose/local.yml config --services 2>/dev/null),)
ifneq ($(PUBLIC_COMPOSE),)
ifeq ($(strip $(SEED_PASSWORD)),)
$(error PUBLIC=1 needs SEED_PASSWORD in .env: the default seeded password is published in the README)
endif
ifeq ($(strip $(POSTGRES_PASSWORD)),)
$(error PUBLIC=1 needs POSTGRES_PASSWORD in .env: the default database password is published in docker-compose.yml)
endif
endif
COMPOSE_BASE := docker compose -f docker-compose.yml
COMPOSE_DEV  := docker compose -f docker-compose.yml -f compose/dev.yml $(AI_COMPOSE) $(DEMO_COMPOSE) $(TELEMETRY_COMPOSE) $(ERRORS_COMPOSE) $(ANALYTICS_COMPOSE)
COMPOSE_SERVE := docker compose -f docker-compose.yml -f compose/serve.yml $(AI_COMPOSE) $(DEMO_COMPOSE) $(TELEMETRY_COMPOSE) $(ERRORS_COMPOSE) $(ANALYTICS_COMPOSE) $(PUBLIC_COMPOSE) $(LOCAL_COMPOSE)
COMPOSE_TEST := docker compose -f docker-compose.yml -f compose/test.yml
TOOLS        := $(COMPOSE_BASE) --profile tools run --rm tools
OPENAPI_RUN  := $(COMPOSE_BASE) --profile platform run --rm --no-deps --user $(UID):$(GID)
PNPM_LOCK    := npx -y pnpm@10 install --lockfile-only
PYTHON_IMAGE := python:3.12-slim
PYTHON_TOOL  := docker run --rm -v $(CURDIR):/repo $(PYTHON_IMAGE) sh -c
SEED_DIR     := services/portal/src/db/seed
CAMPAIGNS_PLAN := services/campaigns/demo-campaigns.json
BILLING_PLAN := services/billing/demo-billing.json
DOCUMENTS_PLAN := services/documents/demo-files.json
TELEMETRY_SERVICES := otel-collector tempo loki alloy prometheus grafana
ERRORS_SERVICES := glitchtip-db glitchtip-valkey glitchtip
ANALYTICS_SERVICES := umami-db umami
MAILPIT_HOST := $(if $(filter 0.0.0.0,$(or $(BIND_ADDR),127.0.0.1)),127.0.0.1,$(or $(BIND_ADDR),127.0.0.1))
MAILPIT_URL  := http://$(MAILPIT_HOST):$(or $(MAILPIT_PORT),7420)/mailpit

.PHONY: help up serve down dev-stop reset logs shell-api shell-web ai-down ai-up build migrate generate seed openapi client openapi-check client-check \
        openapi-portal openapi-billing openapi-campaigns openapi-insights openapi-documents openapi-gateway contract contract-check \
        job-vaccination-reminders job-appointment-reminders reindex-knowledge test test-int test-web test-e2e test-all ui-tour \
        typecheck lint check format prod-build lock lock-api lock-web lock-e2e clean-deps \
        coverage demo-reset errors-setup seed-campaigns seed-documents seed-report mail mail-clear dotnet-openapi campaigns-openapi demo-assets seedgen seedgen-check meddata meddata-check \
        kube-images kube-check kube-up kube-down podman-images podman-up podman-down

help: ## list targets
	@grep -hE '^[a-zA-Z0-9_-]+:.*?## ' Makefile | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-28s\033[0m %s\n", $$1, $$2}'

services/portal/.env:
	@echo "services/portal/.env is missing. Copy services/portal/.env.example to services/portal/.env first." && exit 1

up: services/portal/.env ## dev app (api-dev in watch mode, web-dev with Vite hot reload) next to make serve, on the same database, Kafka and services; starts the shared services only if they are not running; no local models with AI=openrouter
	$(if $(TELEMETRY_COMPOSE),$(COMPOSE_DEV) --profile telemetry up -d --no-recreate $(TELEMETRY_SERVICES))
	$(if $(ERRORS_COMPOSE),$(COMPOSE_DEV) --profile errors up -d --no-recreate $(ERRORS_SERVICES))
	$(if $(ANALYTICS_COMPOSE),$(COMPOSE_DEV) --profile analytics up -d --no-recreate $(ANALYTICS_SERVICES))
	$(COMPOSE_DEV) --profile ai --profile platform up --build -d --no-recreate db kafka kafka-ui mailpit billing campaigns insights documents clamav $(AI_SERVICES)
	$(COMPOSE_DEV) --profile dev up --build -d api-dev gateway-dev web-dev openapi-watch merge-watch client-watch
	-$(MAKE) seed-campaigns
	-$(MAKE) seed-documents
	@echo "dev web: http://localhost:$${WEB_DEV_PORT:-7401}  dev api: http://localhost:$${API_DEV_PORT:-7402}  (make serve keeps running on WEB_PORT)"


serve: services/portal/.env ## production images: the gateway on 0.0.0.0:WEB_PORT in front of the web app, the api and the services
	$(if $(TELEMETRY_COMPOSE),$(COMPOSE_SERVE) --profile telemetry up -d $(TELEMETRY_SERVICES))
	$(if $(ERRORS_COMPOSE),$(COMPOSE_SERVE) --profile errors up -d $(ERRORS_SERVICES))
	$(if $(ANALYTICS_COMPOSE),$(COMPOSE_SERVE) --profile analytics up -d $(ANALYTICS_SERVICES))
	$(COMPOSE_SERVE) --profile ai --profile platform up --build -d db kafka mailpit billing campaigns insights documents clamav $(AI_SERVICES)
	$(COMPOSE_SERVE) --profile tools run --rm --build migrate
	$(COMPOSE_SERVE) up --build -d --wait api web gateway
	$(if $(LOCAL_SERVICES),$(COMPOSE_SERVE) up -d $(LOCAL_SERVICES))
	-$(MAKE) seed-campaigns
	-$(MAKE) seed-documents
	@echo "web: http://localhost:$${WEB_PORT:-7400}"

down: ## stop everything, the production app and the dev app
	$(COMPOSE_TEST) --profile tools --profile test --profile e2e --profile ai --profile platform --profile dev down --remove-orphans

dev-stop: ## stop only the dev app (api-dev, gateway-dev, web-dev and the contract watchers); make serve and the shared services keep running
	$(COMPOSE_DEV) --profile dev stop api-dev gateway-dev web-dev openapi-watch merge-watch client-watch

reset: services/portal/.env ## drop the databases, Kafka and the caught Mailpit messages, start db, migrate, seed (billing, insights and campaigns rebuild from the replayed events; the next make up or make serve seeds the demo campaigns and files)
	$(COMPOSE_TEST) --profile tools --profile test --profile e2e --profile platform down -v --remove-orphans
	$(COMPOSE_DEV) up -d db
	$(MAKE) migrate
	$(MAKE) seed

logs: ## follow the logs of the production api and web and of the dev api and web, whichever are running
	$(COMPOSE_DEV) --profile dev logs -f api web api-dev web-dev

shell-api: ## shell in the api container
	$(COMPOSE_DEV) exec api sh

shell-web: ## shell in the web container
	$(COMPOSE_DEV) exec web sh

ai-down: ## stop the local models and free the GPU (the app falls back to errors on AI features)
	$(COMPOSE_DEV) --profile ai stop llm embed rerank

ai-up: ## start only the local models; nothing to start with AI=openrouter
	$(if $(AI_SERVICES),$(COMPOSE_DEV) --profile ai up -d $(AI_SERVICES),@echo "AI=openrouter: the models run at OpenRouter, no local models to start.")

build: ## build the dev images and the e2e runner without starting anything
	$(COMPOSE_DEV) build api web
	$(COMPOSE_TEST) build e2e

migrate: services/portal/.env ## apply migrations
	$(COMPOSE_DEV) --profile tools run --rm --build migrate

generate: services/portal/.env ## drizzle-kit generate → services/portal/src/db/migrations
	$(COMPOSE_DEV) run --rm --no-deps api pnpm db:generate

seed: services/portal/.env ## load seed data (idempotent)
	$(COMPOSE_DEV) --profile tools run --rm --build seed

openapi: openapi-portal openapi-billing openapi-campaigns openapi-insights openapi-documents ## export the five OpenAPI documents in containers and merge them into the gateway document
	$(MAKE) openapi-gateway

openapi-portal: services/portal/.env ## export services/portal/openapi.json from the api dev image
	$(COMPOSE_DEV) run --rm --no-deps api pnpm openapi:export

DOTNET_SDK := mcr.microsoft.com/dotnet/sdk:10.0

openapi-billing openapi-campaigns: ## rewrite services/<billing|campaigns>/openapi.json: dotnet build generates it, inside the .NET SDK image on a copy of the source
	docker run --rm --user $(UID):$(GID) -e HOME=/tmp -e DOTNET_CLI_HOME=/tmp -e NUGET_PACKAGES=/tmp/nuget -e DOTNET_NOLOGO=1 \
		-v $(CURDIR)/services:/services:ro -v $(CURDIR)/services/$(@:openapi-%=%):/out $(DOTNET_SDK) sh -c '\
		mkdir /tmp/src && cd /services && tar --exclude=bin --exclude=obj -cf - . | tar -xf - -C /tmp/src && cd /tmp/src && \
		dotnet build $(@:openapi-%=%)/src/$(if $(filter openapi-billing,$@),Billing,Campaigns).Api/$(if $(filter openapi-billing,$@),Billing,Campaigns).Api.csproj -v quiet && \
		cp $(@:openapi-%=%)/openapi.json /out/openapi.json'

openapi-insights openapi-documents: services/portal/.env ## export services/<insights|documents>/openapi.json from the service image, run on the checked-out source
	$(OPENAPI_RUN) --build -v $(CURDIR)/services:/contract -e PYTHONPATH=/contract/$(@:openapi-%=%)/src:/contract/libraries/petportal-service/src \
		$(@:openapi-%=%) python -m $(@:openapi-%=%).openapi_export /contract/$(@:openapi-%=%)/openapi.json

REDOCLY := redocly/cli:1.34.5

openapi-gateway: ## merge the five documents into services/gateway/openapi.json; fails when two services publish the same path or operation, or one schema name with different content
	docker run --rm --user $(UID):$(GID) -v $(CURDIR)/services:/services --entrypoint sh $(REDOCLY) /services/gateway/merge-openapi.sh

UV_IMAGE := ghcr.io/astral-sh/uv:0.8.22-python3.12-bookworm-slim
PY_CONTRACTS := services/libraries/petportal-service/src/petportal_service/contracts
RECORD_DATA := WeightData,VaccinationData,MedicationData,VisitData,NoteData,LabData,ImagingData,ProcedureData,AllergyData
CONTRACT_MODELS := docker run --rm --user $(UID):$(GID) -e HOME=/tmp -e UV_CACHE_DIR=/tmp/uv -v $(CURDIR)/services:/services \
	-w /services/libraries/petportal-service $(UV_IMAGE) \
	uvx --from 'datamodel-code-generator[ruff]==0.34.0' --with ruff==0.13.3 python contract_models.py

python-contract: ## generate petportal_service.contracts: the record data models from the portal's OpenAPI document and the invoice models from billing's
	$(CONTRACT_MODELS) /services/portal/openapi.json src/petportal_service/contracts/records.py --roots $(RECORD_DATA) --aliases RecordKind
	$(CONTRACT_MODELS) /services/billing/openapi.json src/petportal_service/contracts/billing.py --roots InvoiceDetailResponse

client: ## generate the typed API client from the merged gateway document
	$(COMPOSE_DEV) run --rm --no-deps web pnpm generate:client

CONTRACT_FILES := $(PY_CONTRACTS) services/gateway/openapi.json services/portal/openapi.json services/billing/openapi.json services/campaigns/openapi.json services/insights/openapi.json services/documents/openapi.json frontend/src/api

contract: openapi client python-contract ## regenerate the whole contract: the five OpenAPI documents, everything Hey API generates from them and the Python record models

contract-check: contract ## fail if any OpenAPI document or anything generated from them differs from what is committed
	@git diff --exit-code --stat -- $(CONTRACT_FILES) && test -z "$$(git status --porcelain --untracked-files=all -- $(CONTRACT_FILES))" || { echo "The contract is stale: run make contract and commit the result."; exit 1; }

openapi-check: contract-check ## alias of make contract-check

client-check: contract-check ## alias of make contract-check

job-vaccination-reminders: ## run the vaccination reminder job once
	$(COMPOSE_DEV) exec api pnpm job vaccination-reminders

job-appointment-reminders: ## run the appointment reminder job once
	$(COMPOSE_DEV) exec api pnpm job appointment-reminders

reindex-knowledge: ## re-embed every knowledge article with the configured embedding model
	$(COMPOSE_DEV) --profile tools run --rm --build seed node dist/jobs/run.js reindex-knowledge

test: ## backend unit tests
	$(COMPOSE_TEST) --profile test run --rm --no-deps backend-test pnpm test

test-int: ## backend integration tests (real postgres)
	$(COMPOSE_TEST) --profile test run --rm backend-test pnpm test:int

test-web: ## frontend unit tests
	$(COMPOSE_DEV) run --rm --no-deps web pnpm test

E2E_COMPOSE          := $(COMPOSE_TEST) -p pet-portal-e2e --profile e2e
E2E_PLATFORM_COMPOSE := $(COMPOSE_TEST) -p pet-portal-e2e-platform --profile e2e-platform

.PHONY: test-e2e-platform test-e2e-snapshots test-e2e-layout serve-app deploy-web deploy-monitor

test-e2e: ## playwright against the production images (api + web, fake AI, demo mode), with axe and screenshots
	mkdir -p e2e/report
	$(E2E_COMPOSE) up --build --abort-on-container-exit --exit-code-from e2e e2e; \
	status=$$?; $(E2E_COMPOSE) down -v --remove-orphans; exit $$status

test-e2e-platform: ## playwright against api + web + Kafka, billing, campaigns, Mailpit, insights and documents (tests/platform)
	mkdir -p e2e/report/platform
	$(E2E_PLATFORM_COMPOSE) up --build --abort-on-container-exit --exit-code-from e2e-platform e2e-platform; \
	status=$$?; $(E2E_PLATFORM_COMPOSE) down -v --remove-orphans; exit $$status

test-e2e-snapshots: ## regenerate the screenshot baselines in tests/visual inside the Playwright image
	mkdir -p e2e/report
	$(E2E_COMPOSE) build api-e2e web-e2e gateway-e2e e2e
	$(E2E_COMPOSE) run --rm e2e pnpm playwright test --project=visual --project=visual-phone --update-snapshots; \
	status=$$?; $(E2E_COMPOSE) down -v --remove-orphans; exit $$status

deploy-web: ## build the web app and publish it to Cloudflare as static files (deploy/cloudflare, needs a wrangler login)
	$(COMPOSE_BASE) -f compose/serve.yml build web
	rm -rf deploy/cloudflare/dist
	id=$$(docker create pet-portal-web:serve) && docker cp $$id:/usr/share/nginx/html deploy/cloudflare/dist && docker rm $$id >/dev/null
	cp deploy/cloudflare/_headers deploy/cloudflare/dist/_headers
	cd deploy/cloudflare && npx --yes wrangler@4 deploy

deploy-monitor: ## publish the uptime monitor to Cloudflare (deploy/cloudflare/monitor.js, needs a wrangler login)
	cd deploy/cloudflare && npx --yes wrangler@4 deploy -c monitor.jsonc

serve-app: ## rebuild and restart only the api, web and gateway of the serve stack, with the same AI, demo, telemetry and errors switches as make serve
	$(COMPOSE_SERVE) up --build -d --wait --no-deps api web gateway

test-e2e-layout: ## the geometry gate alone: every page and overlay at desktop and phone size, normal and 10% larger fonts
	mkdir -p e2e/report
	$(E2E_COMPOSE) build api-e2e web-e2e gateway-e2e e2e
	$(E2E_COMPOSE) run --rm e2e pnpm playwright test --project=smoke --project=layout --project=layout-wide --project=layout-phone --project=layout-phone-wide; \
	status=$$?; $(E2E_COMPOSE) down -v --remove-orphans; exit $$status

ui-tour: ## screenshot every page of the running dev stack at 1440 and 390 px into e2e/report/tour (TOUR_AI=1 also asks the models)
	$(COMPOSE_TEST) build e2e
	mkdir -p e2e/report/tour
	docker run --rm --network host --user $(UID):$(GID) -e BASE_URL=http://localhost:$${WEB_DEV_PORT:-7401} -e TOUR_AI=$${TOUR_AI:-0} \
		-v $(CURDIR)/e2e/tools:/app/tools:ro -v $(CURDIR)/e2e/report:/app/report pet-portal-e2e node tools/ui-tour.ts report/tour

coverage: ## coverage with enforced minimums for every package (the .NET libraries, billing and campaigns need the .NET 10 SDK and Docker, insights and documents need uv)
	$(COMPOSE_TEST) --profile test run --rm backend-test pnpm test:coverage
	$(COMPOSE_DEV) run --rm --no-deps web pnpm test:coverage
	cd services/libraries && MIN_LINE_COVERAGE=85 ./coverage.sh
	cd services/billing && MIN_LINE_COVERAGE=90 ./coverage.sh
	cd services/campaigns && MIN_LINE_COVERAGE=90 ./coverage.sh
	$(MAKE) -C services/insights check
	$(MAKE) -C services/documents check
	$(MAKE) seedgen-check
	$(MAKE) meddata-check

demo-reset: ## demo reset: empty Mailpit, rebuild every sandbox from the seed, keep sandboxes unleased until tokens from before the reset expire, serve again and seed the demo campaigns and files
	$(MAKE) mail-clear
	$(MAKE) reset
	$(COMPOSE_DEV) exec -T db psql -U pet_portal -d pet_portal -c "UPDATE demo_sandboxes SET leased_until = now() + interval '$${DEMO_RESET_HOLD:-61 minutes}'"
	$(MAKE) serve

seed-campaigns: ## seed the demo campaigns of $(CAMPAIGNS_PLAN) into the running campaigns service (sent with opens and clicks, scheduled, draft); skips clinics that already have campaigns
	@for attempt in $$(seq 1 40); do \
	  $(COMPOSE_BASE) --profile platform exec -T campaigns dotnet Campaigns.Api.dll --seed-demo < $(CAMPAIGNS_PLAN) && exit 0; \
	  echo "campaigns or the api is not ready yet, retrying in 5 s"; sleep 5; \
	done; exit 1

seed-documents: ## store the demo files of $(DOCUMENTS_PLAN) (lab results, X-ray reports, vaccination certificates rendered from the visits) in the running documents service; skips files it already has
	@for attempt in $$(seq 1 40); do \
	  $(COMPOSE_BASE) --profile platform exec -T documents python -m documents.demo_seed < $(DOCUMENTS_PLAN) && exit 0; \
	  echo "documents or the api is not ready yet, retrying in 5 s"; sleep 5; \
	done; exit 1

seed-report: ## print what every showcase clinic, sandbox, vet and fixed account holds in the running databases (waits up to SEED_REPORT_WAIT minutes, default 25, for billing and documents to settle after a reset)
	python3 scripts/seed-report.py --wait $${SEED_REPORT_WAIT:-25}

mail: ## print the address of the Mailpit UI, where every email the stack sends is caught
	@echo "Mailpit: $(MAILPIT_URL)$(if $(MAILPIT_UI_AUTH), (basic auth: MAILPIT_UI_AUTH in .env), (no login))"

mail-clear: ## delete every message in Mailpit (DELETE /api/v1/messages, with MAILPIT_UI_AUTH when set); a no-op when Mailpit is not running
	-curl -fsS $${MAILPIT_UI_AUTH:+-u "$$MAILPIT_UI_AUTH"} -X DELETE $(MAILPIT_URL)/api/v1/messages && echo

campaigns-openapi dotnet-openapi: openapi-billing openapi-campaigns ## aliases of make openapi-billing openapi-campaigns

demo-assets: ## render the sample referral letter the demo offers for records import
	$(COMPOSE_DEV) run --rm --no-deps --user 0 -v $(CURDIR)/tools/referral-letter.html:/assets/referral-letter.html:ro -v $(CURDIR)/frontend/public/samples:/out --entrypoint sh documents -c "python -c \"from weasyprint import HTML; HTML('/assets/referral-letter.html').write_pdf('/out/referral-letter.pdf')\" && chown $(UID):$(GID) /out/referral-letter.pdf"

errors-setup: ## create the GlitchTip admin, organisation and the api and web projects; prints the admin login once and the two DSN lines for .env (needs ERRORS=1 and a running stack)
	@$(COMPOSE_SERVE) --profile errors exec -T glitchtip ./manage.py shell < scripts/glitchtip-setup.py 2>/dev/null | awk -f scripts/glitchtip-dsn.awk

seedgen: ## regenerate generated.json and the demo plans of campaigns, billing and documents from tools/seedgen (then make format)
	$(PYTHON_TOOL) "cd /repo/tools/seedgen && PYTHONPATH=src python -m seedgen --manifest /repo/$(SEED_DIR)/manifest.json --out /repo/$(SEED_DIR)/generated.json --campaigns-out /repo/$(CAMPAIGNS_PLAN) --billing-out /repo/$(BILLING_PLAN) --documents-out /repo/$(DOCUMENTS_PLAN) && chown $(UID):$(GID) /repo/$(SEED_DIR)/generated.json /repo/$(CAMPAIGNS_PLAN) /repo/$(BILLING_PLAN) /repo/$(DOCUMENTS_PLAN)"

seedgen-check: ## lint, typecheck and test tools/seedgen
	$(PYTHON_TOOL) "/repo/tools/seedgen/check.sh && chown -R $(UID):$(GID) /repo/tools/seedgen"

meddata: ## rebuild services/portal/src/db/seed/medications.json from the latest UK VMD product database
	$(PYTHON_TOOL) "cd /repo/tools/meddata && pip install --quiet -e . && python -m meddata --out /repo/$(SEED_DIR)/medications.json && chown -R $(UID):$(GID) /repo/tools/meddata /repo/$(SEED_DIR)/medications.json"

meddata-check: ## lint, typecheck and test tools/meddata
	$(PYTHON_TOOL) "/repo/tools/meddata/check.sh && chown -R $(UID):$(GID) /repo/tools/meddata"

test-all: test test-int test-web test-e2e ## backend unit and integration tests, frontend unit tests and the e2e suite

typecheck: ## tsc in all three packages
	$(COMPOSE_DEV) run --rm --no-deps api pnpm typecheck
	$(COMPOSE_DEV) run --rm --no-deps web pnpm typecheck
	$(COMPOSE_TEST) run --rm --no-deps --entrypoint pnpm e2e typecheck

lint: ## eslint in all three packages
	$(COMPOSE_DEV) run --rm --no-deps api pnpm lint
	$(COMPOSE_DEV) run --rm --no-deps web pnpm lint
	$(COMPOSE_TEST) run --rm --no-deps --entrypoint pnpm e2e lint





check: contract-check typecheck lint test test-web ## the full static gate, starting with a stale-contract check

format: ## prettier --write in all three packages
	$(COMPOSE_DEV) run --rm --no-deps api pnpm format
	$(COMPOSE_DEV) run --rm --no-deps web pnpm format
	$(COMPOSE_TEST) run --rm --no-deps --entrypoint pnpm e2e exec prettier --write .

prod-build: ## build the runtime images (through compose, which uses BuildKit) and tag them :local
	$(COMPOSE_BASE) build api web
	docker tag pet-portal-api pet-portal-api:local
	docker tag pet-portal-web pet-portal-web:local

KIND         ?= kind
KUBECTL      ?= kubectl
KIND_CLUSTER ?= petportal
KUBE_IMAGES  := api web gateway billing campaigns insights documents
INGRESS_NGINX := https://raw.githubusercontent.com/kubernetes/ingress-nginx/controller-v1.15.1/deploy/static/provider/kind/deploy.yaml
KUBECONFORM  := ghcr.io/yannh/kubeconform:v0.7.0
KUBE_VERSION := 1.34.0
KUBE_LOCAL   := deploy/k8s/overlays/local
KUBE_OVERLAY ?= $(KUBE_LOCAL)
KUBE_CHECK_OVERLAYS := deploy/k8s/overlays/local deploy/k8s/overlays/local-demo deploy/k8s/overlays/local-telemetry
KUBE_URL     := http://petportal.localtest.me:18080

kube-images: services/portal/.env ## build the runtime images as petportal/<name>:local
	$(COMPOSE_BASE) -p petportal-kube --profile platform build $(KUBE_IMAGES)
	for n in $(KUBE_IMAGES); do docker tag petportal-kube-$$n petportal/$$n:local; done

kube-check: ## render the local, local-demo and local-telemetry overlays and validate them with kubeconform
	set -o pipefail; for o in $(KUBE_CHECK_OVERLAYS); do echo "$$o"; $(KUBECTL) kustomize $$o | docker run --rm -i $(KUBECONFORM) -strict -summary -kubernetes-version $(KUBE_VERSION) - || exit 1; done

kube-up: kube-images ## kind cluster with ingress-nginx and KUBE_OVERLAY (default overlays/local) on http://petportal.localtest.me:18080
	$(KIND) get clusters | grep -qx $(KIND_CLUSTER) || $(KIND) create cluster --name $(KIND_CLUSTER) --config $(KUBE_LOCAL)/kind-cluster.yaml --wait 120s
	$(KIND) load docker-image --name $(KIND_CLUSTER) $(foreach n,$(KUBE_IMAGES),petportal/$(n):local)
	$(KUBECTL) apply -f $(INGRESS_NGINX)
	$(KUBECTL) -n ingress-nginx wait --for=condition=ready pod -l app.kubernetes.io/component=controller --timeout=300s
	$(KUBECTL) -n petportal delete job migrate seed --ignore-not-found
	ok=0; for i in 1 2 3 4 5 6 7 8 9 10; do $(KUBECTL) apply -k $(KUBE_OVERLAY) && ok=1 && break; sleep 6; done; [ $$ok = 1 ]
	$(KUBECTL) -n petportal wait --for=condition=complete job/migrate job/seed --timeout=600s
	for d in $(KUBE_IMAGES); do $(KUBECTL) -n petportal rollout status deployment/$$d --timeout=300s; done
	@echo "web: $(KUBE_URL)"

kube-down: ## delete the kind cluster
	$(KIND) delete cluster --name $(KIND_CLUSTER)

podman-images: ## build the runtime images with podman as petportal/<name>:local
	podman build --target runtime -t petportal/api:local services/portal
	podman build --target runtime -t petportal/web:local frontend
	podman build -t petportal/gateway:local services/gateway
	podman build -t petportal/billing:local -f services/billing/Dockerfile services
	podman build -t petportal/campaigns:local -f services/campaigns/Dockerfile services
	podman build -t petportal/insights:local -f services/insights/Dockerfile services
	podman build -t petportal/documents:local -f services/documents/Dockerfile services

podman-up: ## run the stack as one pod with podman kube play on http://localhost:8088
	sh deploy/podman/up.sh

podman-down: ## remove the podman pod (keeps the volumes)
	sh deploy/podman/down.sh

lock: lock-api lock-web lock-e2e ## regenerate all lockfiles (after editing a package.json)

lock-api: ## regenerate services/portal/pnpm-lock.yaml
	$(TOOLS) sh -c "cd services/portal && $(PNPM_LOCK)"

lock-web: ## regenerate frontend/pnpm-lock.yaml
	$(TOOLS) sh -c "cd frontend && $(PNPM_LOCK)"

lock-e2e: ## regenerate e2e/pnpm-lock.yaml
	$(TOOLS) sh -c "cd e2e && $(PNPM_LOCK)"

clean-deps: ## drop the container-owned node_modules volumes (after a lockfile change)
	$(COMPOSE_TEST) --profile tools --profile test --profile e2e --profile ai down --remove-orphans
	-docker volume rm pet-portal_api_node_modules pet-portal_web_node_modules
