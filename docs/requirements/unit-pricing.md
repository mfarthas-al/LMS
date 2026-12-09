# Selling units (client change, 2026-12-10)

**Client's idea:** students buy **each unit** of a subject separately. Buying **every unit together**
gives a discount.

**Chosen structure (Option B):** a course is a **subject package**, for example
"O/L ICT — 2027 (Sinhala)". It holds the level, stream, year, subject, medium and the "buy all"
discount. Its **units are what students buy**, each with its own price. Lessons sit inside units,
as before.

## Status

| Requirement | Status | Notes |
|---|---|---|
| Each unit has its own price (0 = free unit) | ✅ | Set in the course editor when adding or editing a unit |
| "Buy all units" discount % on the subject package | ✅ | 0–90%; course price = all units minus the discount, rounded to whole rupees |
| Student buys one unit by bank slip | ✅ | "Buy · Rs. X" on each unit of the course page |
| Student buys all remaining units with the discount | ✅ | Price covers only the units they don't have yet |
| Admin approval opens exactly what was paid for | ✅ | One unit, or the whole course |
| Payment lists show which unit a slip is for | ✅ | Student "My payments" and admin payments |
| Catalog and home page show "from Rs. X / unit" | ✅ | |
| Existing courses converted | ✅ | Old course price shared evenly across its units (migration `20261210100000_unit_pricing`) |
| Mobile app (teammate) | 🟡 | Still works: its checkout buys all units. Unit-by-unit buying and unlocking bought units on mobile still to be built |

## Defaults in use (accepted for now, to be reviewed with the client)

1. **Discount:** applies when buying all the units the student doesn't have yet, in one payment.
   A student who already owns 2 units gets the discount on the rest.
2. **New units added later:** a student who bought "all units" gets new units free (they own the
   whole course). A student who bought single units has to buy new units.
3. **Access time:** lifetime, as before.
4. **Who sets the discount:** the course's teacher (admins can change it too).

## Decisions

- ✅ **Unit prices can differ** within a subject (confirmed 2026-12-10).
- 🟡 **The 4 defaults above** are accepted for now (2026-12-10) and go to a **client review**. Update this
  file and the logbook once the review is done.
