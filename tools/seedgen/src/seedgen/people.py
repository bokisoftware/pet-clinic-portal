from dataclasses import dataclass
from typing import Final


@dataclass(frozen=True)
class Person:
    first: str
    last: str


MANAGER: Final = Person("Mary", "Johnson")
SECOND_VET: Final = Person("Thomas", "Brown")
DEMO_OWNER: Final = Person("Susan", "Davis")
UNRELIABLE_OWNER: Final = Person("Robert", "Wilson")
SANDBOX_PEOPLE: Final = (MANAGER, SECOND_VET, DEMO_OWNER, UNRELIABLE_OWNER)
