"use strict";
// Tests for the FDA-PH Food LTO readiness engine. Each block maps to one of the
// "ways this tool could mislead its user" listed in the README.
const { test } = require("node:test");
const assert = require("node:assert");
const LTO = require("../assets/rules.js");

// Helper: every verdict must carry a rule with a real source (never a bare yes/no).
function everyVerdictHasRule(res) {
  for (const v of res.verdicts) {
    assert.ok(v.rule && v.rule.text, `verdict ${v.id} has no rule text`);
    assert.ok(v.rule.source && v.rule.source.url, `verdict ${v.id} rule has no source`);
    assert.strictEqual(typeof v.rule.verified, "boolean", `verdict ${v.id} missing verified flag`);
  }
}

// MISLEAD 1 — a false "you don't need an LTO" for a plain food-service business,
// but it must be flagged (not a bare no) and must not read as a clearance.
test("food service only: no FDA LTO, flagged unverified, loud non-clearance", () => {
  const r = LTO.assess({ activity: "service", packsLabelled: false });
  assert.strictEqual(r.notCovered, false);
  const lto = r.verdicts.find(v => v.id === "lto");
  assert.ok(/LGU|check/i.test(lto.answer), "service LTO verdict should point to the LGU");
  assert.strictEqual(lto.rule.verified, false, "the exemption is the tool's reading, must be unverified");
  assert.ok(r.verdicts.find(v => v.id === "lgu").answer.length > 0, "LGU permit verdict present");
  assert.ok(r.warnings.some(w => /not a clearance|not a clearance|NOT a clearance/i.test(w)), "must warn it is not a clearance");
  everyVerdictHasRule(r);
});

// MISLEAD 1b — a caterer who ALSO packs labelled products must be routed to the LTO path.
test("food service that also packs labelled products: LTO required (manufacturer)", () => {
  const r = LTO.assess({ activity: "service", packsLabelled: true, prepackaged: true });
  assert.strictEqual(r.ltoType, "Food Manufacturer");
  const lto = r.verdicts.find(v => v.id === "lto");
  assert.strictEqual(lto.answer, "Required");
  const cpr = r.verdicts.find(v => v.id === "cpr");
  assert.ok(/Required/.test(cpr.answer), "packed labelled products need a CPR");
});

// MISLEAD 1c — a food-service business that answers it ALSO packs labelled products for sale
// must be told each product needs a CPR, even when the separate "pre-packaged" box is left
// unticked. The CPR verdict must never contradict the LTO verdict (which already treats the
// packing as manufacturing). Selling an unregistered product is an FDA violation.
test("food service that packs labelled products: CPR required even if the prepackaged box is unticked", () => {
  const r = LTO.assess({ activity: "service", packsLabelled: true, prepackaged: false });
  const lto = r.verdicts.find(v => v.id === "lto");
  assert.strictEqual(lto.answer, "Required", "packing labelled products => LTO required");
  const cpr = r.verdicts.find(v => v.id === "cpr");
  assert.ok(/Required/.test(cpr.answer), "packing labelled products for sale needs a CPR per product");
  assert.ok(!/does not get a CPR|Not for unpackaged/i.test(cpr.answer), "CPR verdict must not read as 'not needed'");
});

// Guard the other side: a plain caterer who does NOT pack labelled products still gets no CPR
// (its suppliers register their products), so the fix above does not over-trigger.
test("plain food service (no packing) does not get a product-CPR requirement", () => {
  const r = LTO.assess({ activity: "service", packsLabelled: false, prepackaged: false });
  const cpr = r.verdicts.find(v => v.id === "cpr");
  assert.ok(/suppliers must|do not register/i.test(cpr.answer), "a non-packing caterer registers no products itself");
});

// MISLEAD 4 — the document checklist must match the establishment type and structure,
// and never silently omit or invent documents.
test("manufacturer, sole prop, same address: DTI + SMF + RMP, no mayor's permit", () => {
  const r = LTO.assess({ activity: "manufacturer", structure: "sole", diffAddress: false, prepackaged: true });
  const ids = r.documents.map(d => d.id);
  assert.deepStrictEqual(ids.includes("smf") && ids.includes("rmp"), true, "manufacturer needs Site Master File + Risk Management Plan");
  assert.ok(!ids.includes("mayor"), "same address => no mayor's permit line");
  const busreg = r.documents.find(d => d.id === "busreg");
  assert.ok(/DTI/.test(busreg.label), "sole proprietor => DTI certificate");
  for (const d of r.documents) assert.ok(d.src && d.src.url, `doc ${d.id} has no source`);
});

test("manufacturer, corporation, different address: SEC + mayor's permit", () => {
  const r = LTO.assess({ activity: "manufacturer", structure: "corp", diffAddress: true, prepackaged: true });
  const ids = r.documents.map(d => d.id);
  assert.ok(ids.includes("mayor"), "different address => mayor's permit required");
  const busreg = r.documents.find(d => d.id === "busreg");
  assert.ok(/SEC/.test(busreg.label), "corporation => SEC certificate");
});

test("manufacturer, structure not chosen: busreg names no single document, flagged needsChoice", () => {
  const r = LTO.assess({ activity: "manufacturer", structure: "", prepackaged: true });
  const busreg = r.documents.find(d => d.id === "busreg");
  assert.ok(busreg.needsChoice === true, "unchosen structure must be flagged, not defaulted");
  assert.ok(!/DTI certificate|SEC Certificate/.test(busreg.label), "must not claim a specific document before structure is picked");
});

test("trader/distributor: no Site Master File or Risk Management Plan", () => {
  const r = LTO.assess({ activity: "wholesaler", structure: "corp", prepackaged: true });
  const ids = r.documents.map(d => d.id);
  assert.ok(!ids.includes("smf") && !ids.includes("rmp"), "only manufacturers carry SMF/RMP");
  assert.strictEqual(r.ltoType, "Food Distributor (Wholesaler)");
});

// MISLEAD 6 — CPR advice must be current: no sample submission, correct portal,
// LTO-before-CPR ordering, dairy flagged as outside Circular 2026-0002.
test("CPR advice is current: eServices, no samples, LTO before CPR", () => {
  const r = LTO.assess({ activity: "manufacturer", structure: "sole", prepackaged: true });
  const cpr = r.verdicts.find(v => v.id === "cpr");
  assert.ok(/Required/.test(cpr.answer));
  assert.ok(/no longer submitted|not submitted/i.test(cpr.detail), "must say samples are not submitted");
  const stepsText = r.steps.join(" ");
  assert.ok(!/sample/i.test(stepsText), "no 'submit samples' step anywhere");
  assert.ok(/eservices\.fda\.gov\.ph/.test(stepsText), "points to eServices");
  const ltoStepIdx = r.steps.findIndex(s => /apply for your FDA LTO/i.test(s));
  const cprStepIdx = r.steps.findIndex(s => /register each pre-packaged product/i.test(s));
  assert.ok(ltoStepIdx > -1 && cprStepIdx > ltoStepIdx, "CPR step must come after the LTO step");
});

test("dairy product is flagged as outside Circular 2026-0002", () => {
  const r = LTO.assess({ activity: "manufacturer", prepackaged: true, dairy: true });
  assert.ok(r.warnings.some(w => /dairy/i.test(w) && /2026-0002/.test(w)), "dairy must be flagged against the circular");
});

// MISLEAD 11 — an unknown/empty activity must NOT read as "all clear".
test("unknown or empty activity: notCovered, explicit warning, no empty clearance", () => {
  for (const a of [undefined, "", "bakeshop-franchise", null]) {
    const r = LTO.assess({ activity: a });
    assert.strictEqual(r.notCovered, true, `activity ${JSON.stringify(a)} should be not-covered`);
    assert.strictEqual(r.documents.length, 0);
    assert.ok(r.warnings.some(w => /does NOT mean you are exempt|not guess/i.test(w)), "must warn, not clear");
  }
});

// MISLEAD 2 & 3 — the tool must never fabricate an expiry/fee, and the renewal-window
// date math must be exact at the boundaries.
test("renewalWindow: future beyond 90 days => not-yet, open = expiry - 90d", () => {
  const r = LTO.renewalWindow("2027-06-01", "2027-01-01");
  assert.strictEqual(r.status, "not-yet");
  assert.strictEqual(r.openDate, "2027-03-03"); // 2027-06-01 minus 90 days
});

test("renewalWindow: inside 90 days => open", () => {
  const r = LTO.renewalWindow("2027-06-01", "2027-04-01");
  assert.strictEqual(r.status, "open");
  assert.ok(r.daysToExpiry > 0 && r.daysToExpiry <= 90);
});

test("renewalWindow: on the open boundary => open (inclusive)", () => {
  const r = LTO.renewalWindow("2027-06-01", "2027-03-03");
  assert.strictEqual(r.status, "open");
});

test("renewalWindow: past expiry => expired, surfaced loudly", () => {
  const r = LTO.renewalWindow("2026-01-01", "2026-06-01");
  assert.strictEqual(r.status, "expired");
  assert.ok(/violation/i.test(r.message));
});

test("renewalWindow: invalid/empty input => error, never a fabricated date", () => {
  for (const bad of ["", "  ", "2026/01/01", "01-01-2026", "2026-13-01", "2026-02-30", "soon", null, undefined]) {
    const r = LTO.renewalWindow(bad, "2026-06-01");
    assert.ok(r.error, `"${bad}" must be rejected`);
    assert.strictEqual(r.openDate, undefined, "no date is produced from bad input");
  }
});

test("renewalWindow: leap-year boundary is exact", () => {
  // 2028 is a leap year. 2028-05-01 minus 90 days crosses February (29 days).
  const r = LTO.renewalWindow("2028-05-01", "2028-01-01");
  assert.strictEqual(r.openDate, "2028-02-01"); // 31(Mar)+30(Apr) = 61; +29(Feb) = 90 -> 2028-02-01
});

test("parseISO/toISO round-trip in UTC", () => {
  assert.strictEqual(LTO.toISO(LTO.parseISO("2026-12-29")), "2026-12-29");
  assert.strictEqual(LTO.parseISO("2026-00-10"), null);
});
