#!/bin/sh
set -eu
cd "$(dirname "$0")"
pip install --quiet --disable-pip-version-check -e '.[dev]'
ruff check src tests
ruff format --check src tests
mypy src tests
pytest
