# FDA-PH Food LTO Readiness Helper

A free, single-page, **offline** checklist for food businesses in the Philippines. Answer a
few questions and it tells you whether you need an FDA **License to Operate (LTO)** and
product **Certificates of Product Registration (CPR)**, lists the documents to prepare, and
builds a printable application-prep pack. Part of the **Open MSME** family of free tools for
micro and small businesses in **India and the Philippines**.

## What it does

- Works out, from what your business does with food, whether it needs an FDA **LTO** and
  which establishment type it would be licensed as (Food Manufacturer, Trader, Distributor…).
- Works out whether your **products** need a **CPR**, and reminds you the LTO comes first.
- Lists the **documentary requirements** for the initial food LTO, matched to your
  establishment type and business structure.
- Takes the **expiry date from your own licence** and tells you when the 90-day renewal
  window opens — it does **not** invent an expiry date or a fee (see *Scope & accuracy*).
- Assembles a one-page, printable **prep pack** with your situation, the document checklist
  and the ordered steps.

Every result shows the rule it comes from and whether that rule is **verified against a
source** or is **this tool's own reading**. Nothing is a bare yes/no, and an empty result is
never presented as "you are exempt".

## Who it's for

Caterers, food-tourism vendors, and small food manufacturers in the Philippines getting
ready to apply for or renew an FDA food licence.

## The named rules it implements

| What it uses | Rule / source | Date | Status in this tool |
|---|---|---|---|
| Authority to license food establishments | RA 9711 (FDA Act of 2009); AO 2020-0017 — <https://www.fda.gov.ph/> | 2009 / 2020 | Cited as the licensing authority |
| Initial food LTO document checklist (manufacturers) | FDA Citizen's Charter — Initial Food (Manufacturers) — <https://www.fda.gov.ph/wp-content/uploads/2023/08/1.-Initial-Food.pdf> | 2023 | Checklist source; verify against current charter before filing |
| Initial food LTO document checklist (traders/distributors) | FDA Citizen's Charter — Initial Food (eServices) — <https://www.fda.gov.ph/wp-content/uploads/2023/08/1.-Initial-Food-ESERVICES.pdf> | 2023 | Checklist source; verify against current charter before filing |
| Electronic product registration; no sample submission | FDA Circular 2026-0002 (repeals Circular 2020-033) — <https://www.divinalaw.com/wp-content/uploads/2026/09/FDA-01-FDA-Circular-No.-2026-0002.pdf> | 2026 | CPR now via eServices; samples no longer submitted; locally made milk/dairy excluded |
| CPR validity (initial 2–5 years; renewal 5 years) | AO 2014-0029, via summary — <https://www.tripleiconsulting.com/understanding-fda-certificate-product-registration-cpr/> | 2014 | Stated as general guidance only |
| New fee schedule suspended; old AO 50 s. 2001 fees apply | FDA Advisory 2026-1816 / Dept. Circular 2026-0329 — <https://www.fda.gov.ph/fda-advisory-no-2026-1816-reiteration-on-the-temporary-suspension-of-the-implementation-of-administrative-order-no-2024-0016-pursuant-to-department-circular-no-2026-0329/> | 2026-06-08 | AO 2024-0016 fees suspended; tool does **not** compute a fee |
| Licence validity is disputed while AO 2024-0016 is suspended | AO 2024-0015 (longer validity) vs the suspension circulars — <https://www.manilatimes.net/manilatimes/uploads/images/2025/01/30/527698.pdf> | 2025-01 | Tool does **not** compute validity; user reads expiry off the licence |

The 90-day renewal window and the eServices filing route come from the sources above. Rules
marked "this tool's own reading" in the UI (for example, that a plain restaurant or caterer
falls to the LGU rather than the FDA LTO) are not FDA rulings — confirm them with your LGU
and the FDA.

## Install and run

No build step, no dependencies, no server. It is a static page.

- **Just use it:** open `index.html` in any modern browser. Everything runs locally.
- **Serve it (optional):** `python3 -m http.server 8000` in this folder, then open
  <http://localhost:8000/>.
- **Tests:** `node --test` (runs the pure engine tests in `test/`).

Your answers are stored only in your own browser (`localStorage`) on this one device; they
never leave it and there are no network calls.

## Scope & accuracy — what it does NOT do

- It is **not** an official determination and **not** a filing. It does not submit anything
  to the FDA and it does not make you licensed, compliant or exempt.
- It does **not** compute a licence **fee** or **validity/expiry date**. The new fee schedule
  (AO 2024-0016) is suspended and sources disagree on how long a licence issued today lasts,
  so the tool asks you to type the expiry date printed on your licence and the amount on your
  FDA Order of Payment, and does no arithmetic on the amount.
- The document checklist follows the 2023 FDA Citizen's Charter. **Requirements change —
  always check the current checklist on <https://eservices.fda.gov.ph> before filing.**
- Whether a restaurant/caterer is outside the FDA LTO is this tool's reading of the rules,
  not an FDA ruling. Confirm with your LGU and the FDA.
- It cannot sync between devices or browsers; each device keeps its own answers.

Part of **[Open MSME](https://sreenivas-sadhu-prabhakara.github.io/openmsme/)**. MIT licensed.
