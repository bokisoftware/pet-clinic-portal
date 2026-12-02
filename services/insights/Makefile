UV ?= uv
RUN = $(UV) run --frozen

.PHONY: install lint format typecheck test test-unit check openapi eval-retrieval image

install:
	$(UV) sync --frozen

lint:
	$(RUN) ruff check src tests
	$(RUN) ruff format --check src tests

format:
	$(RUN) ruff format src tests
	$(RUN) ruff check --fix src tests

typecheck:
	$(RUN) mypy --strict

test:
	$(RUN) pytest --cov=insights --cov-report=term-missing --cov-fail-under=85

test-unit:
	$(RUN) pytest -m "not integration"

check: lint typecheck test

openapi:
	$(RUN) python -m insights.openapi_export openapi.json

eval-retrieval:
	$(RUN) python -m insights.eval retrieval --base-url $(or $(BASE_URL),http://localhost:7402) --cases src/insights/eval/retrieval_cases.yaml --out evals/results/retrieval.json

image:
	docker build -t pet-portal-insights:dev -f Dockerfile ..
