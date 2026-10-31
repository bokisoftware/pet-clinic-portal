# 0019. Staff bookings, clinic-added clients and invite links

Date: 2026-10-31

## Status

Accepted. Changes sections of the specification that let only owners book and add pets.

## Context

Owners call the clinic or walk in. A vet must be able to book a visit for any patient of the clinic
and register a new client and their pet, and that client should later be able to use the portal
without the clinic choosing a password for them.

## Decision

- `POST /appointments` accepts vets. A staff booking is `confirmed` at once, may start any time from
  now (no one-hour lead), may name any active vet of the clinic, and still respects opening hours
  and the vet's other bookings. The owner is notified, and so is the assigned vet when a colleague
  booked for them.
- `POST /clients` (vet) creates an owner whose `users.password_hash` is null. Such an account
  cannot log in; a check constraint allows a null password only for owners.
- `POST /clients/{id}/invite` (vet) returns a one-time link valid for 7 days. Only the SHA-256 of
  the 256-bit token is stored (`users.invite_token_hash`, unique); a new invite replaces the old one.
  `POST /auth/activate` sets the password, clears the token, bumps the token version and logs in.
- Registering with the email of a client the clinic added is refused. Claiming by email alone
  would let anyone who knows a client's address read their pet's records.
- `POST /patients` (vet) adds a pet for a client of the vet's clinic.

## Consequences

- Inserting an appointment as `confirmed` emits `petportal.appointment.confirmed.v1` without a
  preceding `requested`; billing and insights already handle events in any order.
- The vet UI gains Add patient (pick a client or create one inline), Book appointment on the
  patient page and New appointment on the schedule, both over the clinic's free slots, and a portal
  invite in the patient's action menu while the owner has no password.
