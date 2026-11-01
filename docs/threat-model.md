# Threat model: the public demo

STRIDE over the parts a stranger can reach. Scope: the web app, the api, billing, insights and
documents behind one hostname, the sandbox pool, the AI provider. Out of scope: the host and the
tunnel (next round).

## Assets

The OpenRouter key and its credit; other visitors' sandboxes; the showcase clinics; the admin
console; availability of the demo; visitor data that should not be there (real names, medical
details typed in despite the warnings).

## Threats and mitigations

| Threat | Example | Mitigation | Left over |
|---|---|---|---|
| Spoofing | Log in as a seeded showcase vet with the documented demo password | The deployment must change seeded passwords or not seed showcase accounts; the admin console sits behind Cloudflare Access | Open until the deployment round |
| Spoofing | Reuse a leaked access token after the sandbox moved on | Access tokens live 15 minutes, leases end two idle hours after the last request, the api checks the lease on every request and refresh | Other services check only the token; covered by the TTL being shorter than the lease |
| Tampering | Lock others out by changing the sandbox vet's password or removing the manager | Guard blocks password, role, clinic and manager changes for demo sessions | |
| Tampering | Poison a shared knowledge article | Knowledge is admin-only | |
| Repudiation | Abuse that cannot be traced | Request logs with a hashed network and trace ids; demo sessions record their hashed network | Hashes are salted per deployment, so they cannot be reversed even by the operator |
| Information disclosure | Read another visitor's sandbox through any service | Clinic-scoped queries everywhere; isolation tests over the api; services check the clinic claim | End-to-end isolation tests across billing and documents are still to come |
| Information disclosure | GPS position in an uploaded photo | Photos are re-encoded without metadata | PDFs and DICOM are stored as uploaded |
| Information disclosure | Prompts retained by a model provider | OpenRouter routing with `data_collection: deny` and zero data retention | Trust in OpenRouter's enforcement |
| Denial of service | Run up the AI bill | Budgets per session, per /64 network per day and globally in calls and dollars, falling back to the fake model; a credit limit on the key | A distributed attacker can still spend the global daily budget, which then only degrades AI answers |
| Denial of service | Lease every sandbox | Turnstile, sessions per network per hour, "demo is busy" | Many networks could still fill the pool for two hours |
| Denial of service | Large uploads | Size limits at nginx and in each service | |
| Elevation of privilege | Switch the demo session to admin | `POST /auth/role` is blocked for demo sessions; sandbox users hold no admin role | |
| Elevation of privilege | Prompt injection makes an agent act | Agents only read; every write needs a person to accept it | Injected text can still mislead an answer |
