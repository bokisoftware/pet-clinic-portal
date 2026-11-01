from typing import Any

from seedgen.generate import Generator
from seedgen.sandboxes import generate_sandboxes

DEFAULT_SEED = 20261102


def generate(manifest: dict[str, Any], seed: int = DEFAULT_SEED) -> dict[str, Any]:
    generator = Generator(manifest, seed)
    data = generator.run()
    data["sandboxes"] = generate_sandboxes(manifest, seed, generator.ids)
    return data
