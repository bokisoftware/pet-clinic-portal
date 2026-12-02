import json
from pathlib import Path
from typing import Any

import httpx
import pytest

from insights.eval import cli
from insights.eval.cases import RetrievalCase, load_suite
from insights.eval.client import article_titles
from insights.eval.report import render_table, report_json, shorten
from insights.eval.scoring import CaseOutcome, first_rank, normalise_title, reciprocal_rank, score

SERVICE_ROOT = Path(__file__).resolve().parents[2]
KNOWLEDGE_SEED = SERVICE_ROOT.parent / "portal" / "src" / "domain" / "seed" / "data" / "knowledge.ts"


def outcome(case_id: str, rank: int | None, error: str | None = None) -> CaseOutcome:
    return CaseOutcome(
        case_id, f"question {case_id}", "Expected", ("A", "Expected") if rank else (), rank, error
    )


def test_first_rank_matches_titles_loosely() -> None:
    titles = ("Gut stasis in rabbits", f"Caring for your dog{chr(0x2019)}s ears")
    assert first_rank("caring for your dog's  ears", titles) == 2
    assert first_rank("Gut stasis in rabbits", titles) == 1
    assert first_rank("Missing", titles) is None
    assert normalise_title("  A  B ") == "a b"


def test_hit_at_k_and_mrr() -> None:
    outcomes = [
        outcome("a", 1),
        outcome("b", 2),
        outcome("c", 4),
        outcome("d", None),
        outcome("e", None, "boom"),
    ]
    result = score(outcomes, (1, 3, 5))
    assert result.cases == 5
    assert result.errors == 1
    assert result.hit_at == {1: 0.2, 3: 0.4, 5: 0.6}
    assert result.mrr == round((1 + 0.5 + 0.25) / 5, 4)
    assert reciprocal_rank(None) == 0.0


def test_empty_score() -> None:
    assert score([], (1,)).hit_at == {1: 0.0}


def test_report_table_and_json() -> None:
    outcomes = [outcome("a", 1), outcome("b", None), outcome("c", None, "login failed")]
    summary = score(outcomes, (1, 3))
    table = render_table(outcomes, summary)
    assert "hit@1 0.333" in table
    assert "login failed" in table
    assert "(none)" in table
    document = report_json(outcomes, summary, "http://api")
    assert document["summary"]["hitAt"] == {"1": 0.3333, "3": 0.3333}
    assert document["cases"][0]["citedTitles"] == ["A", "Expected"]
    assert shorten("abcdef", 5) == "ab..."


def test_article_titles_keep_only_article_citations_in_order() -> None:
    answer = {
        "citations": [
            {"recordId": "r1", "label": "Weight, 3 Oct"},
            {"articleId": "a1", "label": "First"},
            {"articleId": "a2", "label": "Second"},
        ]
    }
    assert article_titles(answer) == ("First", "Second")
    assert article_titles([]) == ()


def test_shipped_cases_reference_seeded_article_titles() -> None:
    suite = load_suite(SERVICE_ROOT / "src" / "insights" / "eval" / "retrieval_cases.yaml")
    assert len(suite.cases) >= 15
    assert len({case.id for case in suite.cases}) == len(suite.cases)
    if KNOWLEDGE_SEED.exists():
        seed = KNOWLEDGE_SEED.read_text()
        for case in suite.cases:
            assert case.expected_title in seed, case.id


def fake_portal(request: httpx.Request) -> httpx.Response:
    path = request.url.path
    if path == "/api/v1/auth/login":
        body = json.loads(request.content)
        if body["password"] != "Passw0rd!":
            return httpx.Response(
                401,
                json={
                    "type": "about:blank",
                    "title": "Unauthorized",
                    "status": 401,
                    "detail": "Unauthorized",
                    "code": "UNAUTHORIZED",
                },
            )
        return httpx.Response(200, json={"accessToken": f"token-{body['email']}"})
    if path == "/api/v1/pets":
        return httpx.Response(200, json=[{"id": "pet-1", "name": "Max"}])
    if path == "/api/v1/pets/pet-1/assistant":
        assert request.headers["authorization"] == "Bearer token-mia@test.com"
        question = json.loads(request.content)["question"]
        label = "Ears" if "ear" in question else "Other"
        return httpx.Response(200, json={"answer": "...", "citations": [{"articleId": "a", "label": label}]})
    return httpx.Response(404)


def case(case_id: str, question: str, pet: str = "Max", expected: str = "Ears") -> RetrievalCase:
    return RetrievalCase(
        id=case_id,
        clinic_slug="north-paws",
        email="mia@test.com",
        pet=pet,
        question=question,
        expected_title=expected,
    )


async def test_run_retrieval_against_a_fake_portal() -> None:
    cases = [case("ears", "my dog's ear"), case("other", "food?"), case("nopet", "x", pet="Rex")]
    outcomes = await cli.run_retrieval(
        "http://portal.test", cases, "Passw0rd!", 5, transport=httpx.MockTransport(fake_portal)
    )
    assert [item.rank for item in outcomes] == [1, None, None]
    assert outcomes[2].error == "mia@test.com has no pet named Rex"


async def test_login_failure_is_reported_per_case() -> None:
    outcomes = await cli.run_retrieval(
        "http://portal.test", [case("a", "ear")], "wrong", 5, transport=httpx.MockTransport(fake_portal)
    )
    assert outcomes[0].error is not None
    assert "401" in outcomes[0].error


async def test_network_failure_is_reported() -> None:
    def refuse(_: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("refused")

    outcomes = await cli.run_retrieval(
        "http://portal.test", [case("a", "ear")], "p", 5, transport=httpx.MockTransport(refuse)
    )
    assert outcomes[0].error is not None
    assert "refused" in outcomes[0].error


def test_main_writes_table_and_json(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    cases_file = tmp_path / "cases.yaml"
    cases_file.write_text(
        "cases:\n  - id: ears\n    clinicSlug: north-paws\n    email: mia@test.com\n    pet: Max\n"
        "    question: my dog's ear\n    expectedTitle: Ears\n"
    )
    original = cli.run_retrieval

    async def fake_run(base_url: str, cases: Any, password: str, timeout: float) -> list[CaseOutcome]:
        return await original(base_url, cases, password, timeout, transport=httpx.MockTransport(fake_portal))

    monkeypatch.setattr(cli, "run_retrieval", fake_run)
    out = tmp_path / "nested" / "results.json"
    code = cli.main(
        [
            "retrieval",
            "--base-url",
            "http://portal.test",
            "--cases",
            str(cases_file),
            "--out",
            str(out),
            "--k",
            "1",
        ]
    )
    assert code == 0
    assert "hit@1 1.000" in capsys.readouterr().out
    assert json.loads(out.read_text())["summary"]["mrr"] == 1.0
