from functools import cache
from importlib.resources import files


@cache
def load_prompt(name: str) -> str:
    return (files("insights") / "prompts" / f"{name}.md").read_text(encoding="utf-8")


def render_prompt(name: str, values: dict[str, str]) -> str:
    text = load_prompt(name)
    for key, value in values.items():
        text = text.replace("{{" + key + "}}", value)
    return text
