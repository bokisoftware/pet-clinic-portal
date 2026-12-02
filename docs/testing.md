# Testing and seed data

## Testing

### Unit (services, agents, jobs)
- File next to the subject: `services/appointments.service.test.ts`.
- Use `test/fakes/` in-memory repositories, `FakeClock`, `FakePublisher` and the `FakeProvider`.
- Every business rule in section 7 and every notification kind in section 12.4 has at least one test, named after the rule.

### Integration (controllers, sockets, events)
- `test/integration/*.test.ts` build the real app with real Postgres (`pet_portal_test` in the test compose override), real repositories, the fake provider and `JOBS_ENABLED=false`. Tables are truncated between tests; `test/helpers/seed.ts` loads the subset of the seed a test needs and `test/helpers/auth.ts` issues tokens per role and clinic.
- Every endpoint: a happy path, the declared error statuses, and a cross-clinic test (a vet or owner of clinic B gets 403/404 on a clinic A resource). Status, body shape and database side effects are asserted.
- Repositories have no dedicated tests; integration tests cover them.

### Frontend unit
Vitest + Testing Library in `frontend/`: forms, role gate, query hooks with MSW, the bell reacting to a mocked socket event. No snapshot tests.

### E2E
Playwright in `e2e/`, against the production images with the fake AI provider and demo mode on (`make test-e2e`). Projects: smoke, chromium, phone, a11y (axe), layout (the geometry gate at desktop and phone size, normal and 10% larger fonts) and visual (screenshot comparisons). `make test-e2e-platform` runs `tests/platform/` against the API, web, Kafka, billing, campaigns, Mailpit, insights and documents. Tests log in once per role and clinic and reuse storage state; API-only checks live in `tests/api/`. No `page.waitForTimeout`; locator assertions with timeouts.

### Services
Billing and campaigns: xUnit with Testcontainers and coverlet. Insights, documents, shared, seedgen and meddata: pytest, ruff and `mypy --strict`. `make coverage` enforces minimum coverage in every package.

### Static checks and commands
`make check` = typecheck (all three Node packages) + lint + backend unit tests + frontend unit tests. Other commands: `make test`, `make test-int`, `make test-web`, `make test-e2e`, `make test-e2e-platform`, `make test-all`, `make kube-check`. Package scripts run only inside containers.

## Seed Data & Test Credentials

### 16.1 Rules
- `make seed` is idempotent: it truncates every table except the migrations table and reloads everything. It refuses to run when `NODE_ENV=production`.
- Fixed UUIDs and credentials live in `services/portal/src/db/seed/manifest.json`. The seed runner reads it; e2e mounts the same file read-only at `/app/seed-manifest.json` and reads it through `e2e/fixtures/seed.ts`.
- Bulk data (`generated.json`) comes from `tools/seedgen` (`make seedgen`): two more showcase clinics, a year of history around a fixed anchor day shifted to the seed date, conversations, saved assistant chats, and 10 demo sandbox clinics. The services' demo plans (campaigns, billing, documents) come from the same generator; `make seed-campaigns` and `make seed-documents` load them into the running services.
- All seeded passwords are `Passw0rd!`, except the sandbox users, who get a random password at every seed.

### 16.2 Fixed id scheme
Valid v4-format UUIDs with a readable tail: `00000000-0000-4000-8000-TTTT0000NNNN`, where `TTTT` is the table code and `NNNN` the row number. Generated rows use the same table code followed by a non-zero digit.

| table | TTTT |
|---|---|
| clinics | 0001 |
| users | 0002 |
| owners | 0003 |
| pets | 0004 |
| records | 0005 |
| appointments | 0006 |
| knowledge_articles | 0007 |
| notifications | 0008 |

### 16.3 Test credentials

The seeded accounts are listed in [Seeded accounts](#seeded-accounts). The same email at two clinics is two accounts with different pets: logging in at `/portal/north-paws` as Sam Rivers never shows Biscuit, who is at Southtail.

### 16.4 Fixed seed contents

**Clinics**
- `north-paws`: Northpaw, 12 Birch Street, `Europe/Berlin`, Mon–Fri 08:00–18:00, Sat 09:00–13:00, Sun closed.
- `south-tails`: Southtail, 8 Harbor Road, `America/New_York`, Mon–Fri 09:00–17:00, Sat–Sun closed.

**Users**: the admin; Dr. Ann James (`general`, `surgery`); Dr. Ben Carter (`dentistry`); Dr. William Clark (`general`); Dr. Laura Miller (`exotics`); Mia Walker; Sam Rivers (north-paws); Noah Reed; Sam Rivers (south-tails). One `owners` row per owner user with a phone number.

**Pets**
| name | species | breed | sex | born | neutered | microchip | owner | clinic |
|---|---|---|---|---|---|---|---|---|
| Max | dog | Labrador Retriever | male | 2019-05-14 | yes | 985112000000001 | Mia | north-paws |
| Luna | cat | European Shorthair | female | 2021-09-02 | yes | 985112000000002 | Sam (north) | north-paws |
| Rocky | dog | Beagle | male | 2017-02-20 | no | 985112000000003 | Noah | south-tails |
| Biscuit | rabbit | Holland Lop | female | 2023-03-30 | no | — | Sam (south) | south-tails |

**Records**
- Max: four weights (30.2 to 32.5 kg over 90 days); Rabies vaccination due in 5 days; DHPP due in 65 days; a visit 14 days ago (author Ann) with diagnosis "Mild otitis externa", ear drops and a follow-up, and an owner summary; a note by Mia.
- Luna: weight 4.1 kg; FVRCP due in 120 days; Rabies due in 9 days.
- Rocky: weight 12.4 kg; Rabies due in 8 days; a visit 40 days ago with a summary.
- Biscuit: weight 1.6 kg; a note by Sam.

**Appointments** (clinic-local times, snapped to opening hours)
| pet | vet | status | when | duration | reason | urgency |
|---|---|---|---|---|---|---|
| Max | Ann | requested | next business day 10:00 | 30 | Follow-up on ear infection | soon |
| Luna | Ben | confirmed | +3 business days 11:30 | 30 | Annual check-up | routine |
| Max | Ann | completed | −14d 10:00 | 30 | Ear scratching | — |
| Luna | Ann | cancelled by Sam ("Travelling") | −5d 09:00 | 15 | Nail trim | — |
| Max | Ben | no_show | −21d 14:00 | 30 | Dental check | — |
| Rocky | William | requested | next business day 09:30 | 15 | Rabies booster | routine |
| Biscuit | Laura | confirmed | +2 business days 14:00 | 60 | Dental check | routine |
| Rocky | William | completed | −40d 11:00 | 30 | Limping | — |

**Knowledge articles**: eleven published articles of general care information: "Caring for your dog's ears" (north-paws), "Rabbit dental health basics" (south-tails), and nine global ones (vaccination schedules, poisonous foods, vomiting and diarrhoea, parasites, healthy weight, exercise, urinary problems in cats, after surgery, gut stasis in rabbits). Chunks and embeddings come from the configured provider at seed time.

**Notifications**
| recipient | kind | about | read |
|---|---|---|---|
| Ann | appointment.requested | Max follow-up | no |
| William | appointment.requested | Rocky rabies booster | no |
| Mia | vaccination.due | Max Rabies | no |
| Noah | vaccination.due | Rocky Rabies | no |
| Sam (north) | appointment.confirmed | Luna check-up | yes |
| Mia | appointment.completed | Max ear visit | yes |
| Sam (north) | appointment.reminder | Luna check-up | yes |
