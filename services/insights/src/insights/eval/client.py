from typing import Any

import httpx

from insights.eval.cases import RetrievalCase


class PortalError(Exception):
    pass


class PortalClient:
    def __init__(self, http: httpx.AsyncClient, password: str) -> None:
        self.http = http
        self.password = password
        self.tokens: dict[tuple[str, str], str] = {}
        self.pets: dict[tuple[str, str], dict[str, str]] = {}

    async def request(self, method: str, path: str, token: str | None = None, body: Any = None) -> Any:
        headers = {"authorization": f"Bearer {token}"} if token else {}
        try:
            response = await self.http.request(method, path, json=body, headers=headers)
        except httpx.HTTPError as error:
            raise PortalError(f"{method} {path} failed: {error}") from error
        if response.status_code >= 400:
            raise PortalError(f"{method} {path} returned {response.status_code}: {response.text[:200]}")
        return response.json()

    async def token_for(self, case: RetrievalCase) -> str:
        key = (case.clinic_slug, case.email)
        if key not in self.tokens:
            body = {"clinicSlug": case.clinic_slug, "email": case.email, "password": self.password}
            answer = await self.request("POST", "/api/v1/auth/login", body=body)
            self.tokens[key] = str(answer["accessToken"])
        return self.tokens[key]

    async def pet_id_for(self, case: RetrievalCase, token: str) -> str:
        key = (case.clinic_slug, case.email)
        if key not in self.pets:
            pets = await self.request("GET", "/api/v1/pets", token=token)
            self.pets[key] = {str(pet["name"]).casefold(): str(pet["id"]) for pet in pets}
        pet_id = self.pets[key].get(case.pet.casefold())
        if pet_id is None:
            raise PortalError(f"{case.email} has no pet named {case.pet}")
        return pet_id

    async def cited_article_titles(self, case: RetrievalCase) -> tuple[str, ...]:
        token = await self.token_for(case)
        pet_id = await self.pet_id_for(case, token)
        answer = await self.request(
            "POST", f"/api/v1/pets/{pet_id}/assistant", token=token, body={"question": case.question}
        )
        return article_titles(answer)


def article_titles(answer: Any) -> tuple[str, ...]:
    citations = answer.get("citations", []) if isinstance(answer, dict) else []
    return tuple(
        str(citation["label"])
        for citation in citations
        if isinstance(citation, dict) and citation.get("articleId") and "label" in citation
    )
