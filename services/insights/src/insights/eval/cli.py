import argparse
import asyncio
import json
import sys
from collections.abc import Sequence
from pathlib import Path

import httpx

from insights.eval.cases import RetrievalCase, load_suite
from insights.eval.client import PortalClient, PortalError
from insights.eval.report import render_table, report_json
from insights.eval.scoring import CaseOutcome, first_rank, score

DEFAULT_PASSWORD = "Passw0rd!"


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="python -m insights.eval", description="Evaluation harnesses")
    commands = parser.add_subparsers(dest="command", required=True)
    retrieval = commands.add_parser("retrieval", help="Score the assistant's knowledge citations")
    retrieval.add_argument("--base-url", default="http://localhost:3000")
    retrieval.add_argument("--cases", type=Path, required=True)
    retrieval.add_argument("--out", type=Path, default=Path("retrieval-results.json"))
    retrieval.add_argument("--password", default=DEFAULT_PASSWORD)
    retrieval.add_argument("--timeout", type=float, default=120.0)
    retrieval.add_argument("--k", type=int, nargs="+", default=[1, 3, 5])
    return parser


async def evaluate_case(client: PortalClient, case: RetrievalCase) -> CaseOutcome:
    try:
        titles = await client.cited_article_titles(case)
    except PortalError as error:
        return CaseOutcome(case.id, case.question, case.expected_title, (), None, str(error))
    return CaseOutcome(
        case.id, case.question, case.expected_title, titles, first_rank(case.expected_title, titles)
    )


async def run_retrieval(
    base_url: str,
    cases: Sequence[RetrievalCase],
    password: str,
    timeout: float,
    transport: httpx.AsyncBaseTransport | None = None,
) -> list[CaseOutcome]:
    async with httpx.AsyncClient(base_url=base_url, timeout=timeout, transport=transport) as http:
        client = PortalClient(http, password)
        return [await evaluate_case(client, case) for case in cases]


def main(argv: Sequence[str] | None = None) -> int:
    arguments = build_parser().parse_args(argv)
    suite = load_suite(arguments.cases)
    outcomes = asyncio.run(
        run_retrieval(arguments.base_url, suite.cases, arguments.password, arguments.timeout)
    )
    summary = score(outcomes, arguments.k)
    sys.stdout.write(render_table(outcomes, summary) + "\n")
    arguments.out.parent.mkdir(parents=True, exist_ok=True)
    arguments.out.write_text(json.dumps(report_json(outcomes, summary, arguments.base_url), indent=2) + "\n")
    sys.stdout.write(f"results written to {arguments.out}\n")
    return 0 if summary.errors == 0 else 1
