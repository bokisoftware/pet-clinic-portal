from documents.letterheads.schemas import LetterheadBody, LetterheadResponse
from documents.pdfs.render import Letterhead
from documents.repository import LetterheadText


def letterhead_response(letterhead: Letterhead) -> LetterheadResponse:
    return LetterheadResponse(
        clinic_name=letterhead.clinic_name or "Clinic",
        address_lines=letterhead.address_lines,
        phone=letterhead.phone,
        email=letterhead.email,
        website=letterhead.website,
        accent_color=letterhead.accent_color,
        footer=letterhead.footer,
        has_logo=letterhead.logo is not None,
    )


def letterhead_text(body: LetterheadBody) -> LetterheadText:
    return LetterheadText(
        clinic_name=body.clinic_name,
        address_lines=[line for line in body.address_lines if line],
        phone=body.phone,
        email=body.email,
        website=body.website,
        accent_color=body.accent_color.lower(),
        footer=body.footer,
    )
