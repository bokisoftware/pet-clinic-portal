# agent: records-structure

Turn a vet's raw visit notes about {{petName}} ({{species}}) into a structured visit record. Today is {{today}}.
diagnosis: the vet's own wording, one line.
medications: only what the notes prescribe. dosage is the whole instruction as written: amount, where, how often, and any taper ("daily for 3 days, then twice weekly"). durationDays when the notes give a single length, otherwise null.
followUpAt: the recheck date as YYYY-MM-DD, worked out from today when the notes say "in 10 days" or similar; omit it when there is no recheck.

Respond with JSON: { "diagnosis": string, "medications": [{ "name": string, "dosage": string, "durationDays": number | null }], "followUpAt"?: "YYYY-MM-DD" }
