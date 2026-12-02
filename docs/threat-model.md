# Threat model

## Threat model: the public demo

STRIDE over the parts a stranger can reach. Scope: the web app, the api, billing, insights and
documents behind one hostname, the sandbox pool, the AI provider. Out of scope: the host.

## Assets

The OpenRouter key and its credit; other visitors' sandboxes; the showcase clinics; the admin
console; availability of the demo; visitor data that should not be there (real names, medical
details typed in despite the warnings).

## Threats and mitigations

| Threat | Example | Mitigation | Left over |
|---|---|---|---|
| Spoofing | Log in to a showcase clinic with the password the README publishes | Deliberate: the showcase clinics hold fictional data and `make demo-reset` rebuilds them | Showcase logins are not demo sessions, so the guard does not apply: a visitor can change a showcase password or data and lock others out until the reset |
| Spoofing | Log in as `admin@test.com` with the published password | The admin entry on the login page appears only in the dev stack | The published password still opens the admin console for anyone who reads the README |
| Spoofing | Log in to a leased sandbox directly as its vet or owner (predictable `clinicNN` emails) | Sandbox users get a random password at every seed that nobody knows, so the only way in is a lease | |
| Spoofing | Reuse a leaked access token after the sandbox moved on | Access tokens live 15 minutes, leases end two idle hours after the last request, the api checks the lease on every request and refresh | Other services check only the token; covered by the TTL being shorter than the lease |
| Tampering | Lock others out by changing the sandbox vet's password or removing the manager | Guard blocks password and role changes, creating or deactivating a clinic, deactivating staff and manager changes for demo sessions | |
| Tampering | Poison a shared knowledge article | Knowledge is admin-only | |
| Tampering | Upload malware, an explicit image or a PDF with scripts through the demo or a real account | Demo sessions cannot upload (403 on every upload route; record import takes only the bundled sample by SHA-256). Elsewhere: type by file signature, ClamAV, a local explicit-image classifier, and PDFs with scripts, attachments or a password refused; the scan fails closed | The classifier judges images only, not text inside PDFs or DICOM pixel data; a clean scan is not proof a file is harmless |
| Repudiation | Abuse that cannot be traced | Request logs with a hashed network and trace ids; demo sessions record their hashed network | Hashes are salted per deployment, so they cannot be reversed even by the operator |
| Information disclosure | Read another visitor's sandbox through any service | Clinic-scoped queries everywhere; isolation tests over the api; services check the clinic claim | The end-to-end isolation tests cover the api, not billing or documents |
| Information disclosure | GPS position in an uploaded photo | Photos are re-encoded without metadata | PDFs and DICOM are stored as uploaded |
| Information disclosure | Prompts retained by a model provider | OpenRouter routing with `data_collection: deny` and zero data retention | Trust in OpenRouter's enforcement |
| Denial of service | Run up the AI bill | Budgets per session, per /64 network per day and globally in calls and dollars, falling back to the fake model; a credit limit set on the key at OpenRouter | A distributed attacker can still spend the global daily budget, which then only degrades AI answers |
| Denial of service | Lease every sandbox | Turnstile, sessions per network per hour, "demo is busy" | Many networks could still fill the pool until their sessions go idle for ten minutes |
| Denial of service | Large uploads | Size limits at the gateway and in each service | |
| Elevation of privilege | Switch the demo session to admin | `POST /auth/role` is blocked for demo sessions; sandbox users hold no admin role | |
| Elevation of privilege | Prompt injection makes an agent act | Agents only read; every write needs a person to accept it | Injected text can still mislead an answer |
