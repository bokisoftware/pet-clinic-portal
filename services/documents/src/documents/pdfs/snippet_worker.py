import json
import resource
import sys
from typing import Any, Final, TextIO

from documents.pdfs.snippets import BROKEN_MESSAGE, SnippetRenderError, render_text

MEMORY_LIMIT_BYTES: Final = 256 * 1024 * 1024


CPU_LIMIT_SECONDS: Final = 5


def render_request(raw: str) -> dict[str, Any]:
    try:
        request = json.loads(raw)
        sources = request["sources"]
        context = request["context"]
        return {"texts": [render_text(str(source), context) for source in sources]}
    except SnippetRenderError as error:
        return {"error": str(error)}
    except Exception:
        return {"error": BROKEN_MESSAGE}


def run(source: TextIO, sink: TextIO) -> int:
    sink.write(json.dumps(render_request(source.read())))
    sink.flush()
    return 0


def limit_resources() -> None:
    resource.setrlimit(resource.RLIMIT_AS, (MEMORY_LIMIT_BYTES, MEMORY_LIMIT_BYTES))
    resource.setrlimit(resource.RLIMIT_CPU, (CPU_LIMIT_SECONDS, CPU_LIMIT_SECONDS))


if __name__ == "__main__":
    limit_resources()
    sys.exit(run(sys.stdin, sys.stdout))
