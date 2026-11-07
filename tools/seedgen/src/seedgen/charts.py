from datetime import date, timedelta
from typing import Any

from seedgen.catalog import ALLERGIES, IMAGING_BY_REASON, LAB_TESTS, NOTES, PROCEDURES, VACCINES, Condition
from seedgen.fixed import RecordSpec
from seedgen.rules import LAB_TESTS_BY_NAME, PetState, Vet, World, lab_result, to_hhmm, weight_on


class Charts:
    def __init__(self, world: World) -> None:
        self.world = world

    def record(self, pet: PetState, vet: Vet, day: date, minute: int, kind: str, data: dict[str, Any]) -> str:
        record_id = self.world.ids.next("records")
        self.world.output["records"].append(
            {
                "id": record_id,
                "petId": pet.id,
                "clinicId": self.world.clinic_id(self.world.plan(pet.clinic_key)),
                "authorUserId": vet.id,
                "kind": kind,
                "date": day.isoformat(),
                "time": to_hhmm(minute),
                "data": data,
            }
        )
        pet.last_records[kind] = record_id
        return record_id

    def add_visit_records(
        self, pet: PetState, vet: Vet, day: date, start: int, condition: Condition | None
    ) -> None:
        minute = start + self.world.rng.randint(5, 20)
        if pet.species in ("dog", "cat", "rabbit") or self.world.rng.random() < 0.5:
            self.record(pet, vet, day, minute, "weight", {"kg": weight_on(pet, day, self.world.rng)})
        if condition is not None and condition.diagnosis != "Healthy, no findings":
            visit: dict[str, Any] = {
                "diagnosis": condition.diagnosis,
                "medications": [
                    {
                        "name": m.name,
                        "dosage": m.dosage,
                        **({"durationDays": m.duration_days} if m.duration_days else {}),
                    }
                    for m in condition.medications
                ],
            }
            if condition.follow_up_days is not None:
                visit["followUpAt"] = (day + timedelta(days=condition.follow_up_days)).isoformat()
            self.record(pet, vet, day, minute + 1, "visit", visit)
        for vaccine in () if pet.has_fixture_vaccinations else VACCINES[pet.species]:
            due = pet.vaccines_due.get(vaccine)
            if due is None or due <= day + timedelta(days=30):
                next_due = day + timedelta(days=365)
                pet.vaccines_due[vaccine] = next_due
                self.record(
                    pet,
                    vet,
                    day,
                    minute + 2,
                    "vaccination",
                    {"vaccine": vaccine, "nextDueAt": next_due.isoformat()},
                )
        if self.world.rng.random() < 0.15:
            self.record(pet, vet, day, minute + 3, "note", {"text": self.world.rng.choice(NOTES)})
        self.add_clinical_records(pet, vet, day, minute + 4, condition)

    def add_clinical_records(
        self, pet: PetState, vet: Vet, day: date, minute: int, condition: Condition | None
    ) -> None:
        rng = self.world.clinical_rng
        if not pet.allergy_checked:
            pet.allergy_checked = True
            if rng.random() < 0.07:
                substance, reaction, severity = rng.choice(ALLERGIES)
                allergy = {"substance": substance, "reaction": reaction, "severity": severity}
                self.record(pet, vet, day, minute, "allergy", allergy)
        sick = condition is not None and condition.diagnosis != "Healthy, no findings"
        if sick and rng.random() < 0.3:
            for test in rng.sample(LAB_TESTS, 3):
                self.record(pet, vet, day, minute + 1, "lab", lab_result(test, rng))
        if condition is not None:
            for keyword, modality, region, findings in IMAGING_BY_REASON:
                if keyword.lower() in condition.reason.lower() and rng.random() < 0.6:
                    imaging = {"modality": modality, "region": region, "findings": findings}
                    self.record(pet, vet, day, minute + 2, "imaging", imaging)
        if rng.random() < 0.06:
            procedure = {"procedure": rng.choice(PROCEDURES[pet.species])}
            self.record(pet, vet, day, minute + 3, "procedure", procedure)

    def scripted_record(self, pet: PetState, vet: Vet, day: date, minute: int, spec: RecordSpec) -> None:
        if spec.kind == "weight":
            kg = spec.data.get("kg")
            self.record(pet, vet, day, minute, "weight", {"kg": kg or weight_on(pet, day, self.world.rng)})
        elif spec.kind == "lab":
            for name in spec.data["tests"]:
                result = lab_result(LAB_TESTS_BY_NAME[name], self.world.clinical_rng)
                self.record(pet, vet, day, minute, "lab", result)
        elif spec.kind == "vaccination":
            next_due = day + timedelta(days=365)
            pet.vaccines_due[spec.data["vaccine"]] = next_due
            data = {"vaccine": spec.data["vaccine"], "nextDueAt": next_due.isoformat()}
            self.record(pet, vet, day, minute, "vaccination", data)
        else:
            self.record(pet, vet, day, minute, spec.kind, dict(spec.data))
