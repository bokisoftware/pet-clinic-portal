from documents.repository import TemplateChanges, TemplateRow
from documents.templates.schemas import TemplateBody, TemplatePatch, TemplateResponse
from documents.templates.service import NewTemplate


def template_response(row: TemplateRow) -> TemplateResponse:
    return TemplateResponse.model_validate(
        {
            "id": row.id,
            "clinic_id": row.clinic_id,
            "kind": row.kind,
            "name": row.name,
            "is_default": row.is_default,
            "intro": row.intro,
            "closing": row.closing,
            "sections": list(row.sections),
        }
    )


def new_template(body: TemplateBody) -> NewTemplate:
    return NewTemplate(
        kind=body.kind,
        name=body.name,
        is_default=body.is_default,
        intro=body.intro,
        closing=body.closing,
        sections=list(body.sections),
    )


def template_changes(body: TemplatePatch) -> TemplateChanges:
    changes: TemplateChanges = {}
    if body.name is not None:
        changes["name"] = body.name
    if body.is_default is not None:
        changes["is_default"] = body.is_default
    if body.intro is not None:
        changes["intro"] = body.intro
    if body.closing is not None:
        changes["closing"] = body.closing
    if body.sections is not None:
        changes["sections"] = list(body.sections)
    return changes
