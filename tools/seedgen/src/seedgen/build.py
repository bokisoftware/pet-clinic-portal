from typing import Any

from seedgen.generate import Generator
from seedgen.sandboxes import generate_sandboxes


def generate(manifest: dict[str, Any], seed: int = 20261102) -> dict[str, Any]:
    generator = Generator(manifest, seed)
    data = generator.run()
    data["sandboxes"] = generate_sandboxes(manifest, seed, generator.ids)
    return data
