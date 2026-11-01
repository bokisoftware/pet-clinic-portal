from importlib.resources import files
from typing import Final

MIGRATIONS: Final = str(files("documents") / "migrations")
