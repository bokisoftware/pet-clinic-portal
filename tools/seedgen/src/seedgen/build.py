from typing import Any

from seedgen.extras import Extras
from seedgen.generate import Generator
from seedgen.rules import CLINIC_PLANS
from seedgen.sandboxes import generate_sandboxes

DEFAULT_SEED = 20261102
CHATS_PER_CLINIC = 2


def generate(manifest: dict[str, Any], seed: int = DEFAULT_SEED) -> dict[str, Any]:
    generator = Generator(manifest, seed)
    data = generator.run()
    extras = Extras(generator)
    for plan in CLINIC_PLANS:
        extras.add_threads(plan, plan.threads)
        extras.add_chats(plan, CHATS_PER_CLINIC)
    extras.add_fixed_owner_chats()
    extras.add_fixed_owner_threads()
    data["conversations"] = generator.output["conversations"]
    data["assistantChats"] = generator.output["assistantChats"]
    sandboxes, sandbox_campaigns, sandbox_plans = generate_sandboxes(manifest, seed, generator.ids)
    data["sandboxes"] = sandboxes
    showcase = [extras.showcase_campaigns(plan, index) for index, plan in enumerate(CLINIC_PLANS)]
    data["campaignPlan"] = {"clinics": showcase + sandbox_campaigns}
    data["billingPlan"] = {"unpaidAppointmentIds": generator.unpaid + sandbox_plans.unpaid}
    data["documentsPlan"] = {"files": generator.files + sandbox_plans.files}
    return data
