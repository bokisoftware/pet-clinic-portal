UV ?= uv
RUN = $(UV) run --frozen

.PHONY: install lint format typecheck test test-unit check openapi image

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
	$(RUN) pytest --cov=documents --cov-report=term-missing --cov-fail-under=90

test-unit:
	$(RUN) pytest -m "not integration"

check: lint typecheck test

openapi:
	$(RUN) python -m documents.openapi_export openapi.json

image:
	docker build -t pet-portal-documents:dev -f Dockerfile ..
