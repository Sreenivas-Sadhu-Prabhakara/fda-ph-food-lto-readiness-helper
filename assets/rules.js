/* FDA-PH Food LTO Readiness Helper — core logic + sourced data.
 * No network, no DOM here: pure functions so Node can import and test them.
 * Every rule carries its source and a `verified` flag; unsourced/disputed = false.
 * Part of Open MSME. MIT. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.LTO = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* ---- Sources (named once, reused by every rule that cites them) ---- */
  var SRC = {
    charterMfr: {
      name: "FDA Citizen's Charter — Initial Food LTO (Food Manufacturers), under AO 2020-0017",
      url: "https://www.fda.gov.ph/wp-content/uploads/2023/08/1.-Initial-Food.pdf",
      date: "2023"
    },
    charterTrader: {
      name: "FDA Citizen's Charter — Initial Food LTO (Food Traders and Distributors), under AO 2020-0017",
      url: "https://www.fda.gov.ph/wp-content/uploads/2023/08/1.-Initial-Food-ESERVICES.pdf",
      date: "2023"
    },
    ra9711: {
      name: "RA 9711 (FDA Act of 2009) and AO 2020-0017 — authority to license food establishments",
      url: "https://www.fda.gov.ph/",
      date: "2009 / 2020"
    },
    cprCircular: {
      name: "FDA Circular 2026-0002 — electronic registration of processed food (repeals Circular 2020-033); AO 2014-0029",
      url: "https://www.divinalaw.com/wp-content/uploads/2026/09/FDA-01-FDA-Circular-No.-2026-0002.pdf",
      date: "2026"
    },
    cprValidity: {
      name: "CPR validity under AO 2014-0029 (initial 2–5 years; renewal 5 years)",
      url: "https://www.tripleiconsulting.com/understanding-fda-certificate-product-registration-cpr/",
      date: "2014"
    },
    feeSuspension: {
      name: "FDA Advisory 2026-1816 / Department Circular 2026-0329 — new fee schedule (AO 2024-0016) suspended; old AO 50 s. 2001 fees apply",
      url: "https://www.fda.gov.ph/fda-advisory-no-2026-1816-reiteration-on-the-temporary-suspension-of-the-implementation-of-administrative-order-no-2024-0016-pursuant-to-department-circular-no-2026-0329/",
      date: "2026-06-08"
    },
    validityDispute: {
      name: "AO 2024-0015 set longer licence lives; sources disagree whether they apply while AO 2024-0016 is suspended",
      url: "https://www.manilatimes.net/manilatimes/uploads/images/2025/01/30/527698.pdf",
      date: "2025-01"
    }
  };

  var PORTAL = "https://eservices.fda.gov.ph";

  /* ---- Establishment activities ----
   * value = stable id used by the engine; label = what the user reads.
   * ltoType is the FDA establishment class that an LTO is issued for, or null
   * when this activity is not an FDA-licensed establishment on its own. */
  var ACTIVITIES = {
    service:     { label: "Prepare and serve food directly to customers (restaurant, canteen, catering, food stall)", ltoType: null },
    manufacturer:{ label: "Make, cook, process, bottle or repack food to sell under a label", ltoType: "Food Manufacturer" },
    trader:      { label: "Trade packaged food — buy and sell under your own name without a store or warehouse", ltoType: "Food Trader" },
    importer:    { label: "Import food into the Philippines to sell", ltoType: "Food Distributor (Importer)" },
    exporter:    { label: "Export food", ltoType: "Food Distributor (Exporter)" },
    wholesaler:  { label: "Distribute or wholesale packaged food made by others", ltoType: "Food Distributor (Wholesaler)" },
    retailer:    { label: "Retail pre-packaged food made and FDA-registered by others (e.g. a store)", ltoType: null }
  };

  /* Business structures -> which business-registration document the FDA checklist asks for. */
  var STRUCTURES = {
    sole:   { label: "Single proprietorship", regDoc: "Certificate of Business Name Registration from the DTI" },
    corp:   { label: "Corporation / partnership", regDoc: "SEC Certificate of Registration and Articles of Incorporation" },
    coop:   { label: "Cooperative", regDoc: "Cooperative Development Authority (CDA) Certificate of Registration and Articles of Cooperation" },
    gocc:   { label: "Government-owned or controlled corporation", regDoc: "The law or charter creating the establishment, or its SEC Certificate of Registration and Articles of Incorporation" }
  };

  function activityIsLto(a) { return !!(ACTIVITIES[a] && ACTIVITIES[a].ltoType); }

  /* ---- Document checklist, sourced to the FDA Citizen's Charter (AO 2020-0017) ----
   * `forMfr` items apply to Food Manufacturers; others apply to all LTO types.
   * The business-registration document is built from the chosen structure so the
   * tool never implies one structure's document fits another. */
  function documentsFor(ans) {
    var isMfr = ans.ltoType === "Food Manufacturer";
    var src = isMfr ? SRC.charterMfr : SRC.charterTrader;
    var struct = STRUCTURES[ans.structure]; // may be undefined when not chosen yet
    var busreg = struct
      ? { id: "busreg", label: "Proof of business registration: " + struct.regDoc,
          note: "Submitted as a scanned PDF. Matches your chosen business structure (" + struct.label + ").", src: src }
      : { id: "busreg", label: "Proof of business registration (DTI / SEC / CDA / charter)",
          note: "Choose your business structure on the first tab so this tool names the exact document — it will not guess.", src: src, needsChoice: true };
    var docs = [
      { id: "eform", label: "Accomplished e-Application Form on FDA eServices",
        note: "Includes the location plan, GPS coordinates, the Qualified Person's name, and the self-declaration.", src: src },
      busreg,
      { id: "income", label: "Proof of income: latest Audited Financial Statement with balance sheet, OR a notarised Statement/Certification of Initial Capitalization",
        note: "A new business with no audited statement yet uses the notarised initial-capitalization certificate.", src: src },
      { id: "payment", label: "Payment of fees (FDA Order of Payment)",
        note: "Fees are set by AO 50 s. 2001 (tiered by gross annual sales, plus 1% Legal Research Fee); the newer AO 2024-0016 schedule is suspended. The exact amount is on the Order of Payment the system generates — this tool does not compute it.", src: SRC.feeSuspension }
    ];
    if (ans.diffAddress) docs.push({
      id: "mayor", label: "Business permit (e.g. Mayor's Permit)",
      note: "Required because your operating address is different from your registered business-name address.", src: src });
    if (isMfr) {
      docs.push({ id: "smf", label: "Site Master File",
        note: "Presented to FDA inspectors during the pre-licensing inspection, not uploaded.", src: SRC.charterMfr });
      docs.push({ id: "rmp", label: "Risk Management Plan",
        note: "Presented to FDA inspectors during the pre-licensing inspection, not uploaded.", src: SRC.charterMfr });
    }
    return docs;
  }

  /* ---- The readiness decision ----
   * Input: a plain answers object (all fields optional; unknowns are handled, not assumed).
   * Output: verdicts (each with the rule it came from), the document checklist, ordered
   * steps, and warnings. Never a bare yes/no, never a silent empty "all clear". */
  function assess(ans) {
    ans = ans || {};
    var activity = ans.activity;
    var known = Object.prototype.hasOwnProperty.call(ACTIVITIES, activity);
    var out = { verdicts: [], documents: [], steps: [], warnings: [], notCovered: false, ltoType: null };

    if (!known) {
      out.notCovered = true;
      out.warnings.push("No business activity chosen yet, or it is not one this tool covers. Choose what your business does — this tool does not guess, and an empty result does NOT mean you are exempt.");
      return out;
    }

    // Does the service/retail business ALSO manufacture or pack labelled products for sale?
    var alsoPacks = activity === "service" && ans.packsLabelled === true;
    var ltoActivity = alsoPacks ? "manufacturer" : activity;
    var needsLto = activityIsLto(ltoActivity);
    out.ltoType = needsLto ? ACTIVITIES[ltoActivity].ltoType : null;

    // Verdict 1 — FDA License to Operate
    if (needsLto) {
      out.verdicts.push({
        id: "lto", title: "FDA License to Operate (LTO)", answer: "Required",
        detail: "Your activity (" + ACTIVITIES[ltoActivity].label + ") is an FDA-regulated food establishment, licensed as: " + out.ltoType + "." +
          (alsoPacks ? " You chose food service but also make or pack labelled products for sale, so the LTO covers that manufacturing activity." : ""),
        rule: { text: "An FDA LTO is required to manufacture, import, export, distribute, wholesale or trade FDA-regulated processed/pre-packaged food.", source: SRC.ra9711, verified: true }
      });
    } else if (activity === "service") {
      out.verdicts.push({
        id: "lto", title: "FDA License to Operate (LTO)", answer: "Probably not from the FDA — check with your LGU",
        detail: "Food you prepare and serve directly to customers is normally licensed by your Local Government Unit (sanitary permit and business/mayor's permit), not by an FDA LTO. The FDA LTO covers food you manufacture, import, distribute or trade as a labelled product.",
        rule: { text: "This is the tool's reading of FDA scope under RA 9711 / AO 2020-0017; the FDA does not publish a blanket restaurant exemption. Confirm with your LGU and the FDA. If you also pack labelled products for sale, you DO need an LTO for that.", source: SRC.ra9711, verified: false }
      });
    } else { // retailer
      out.verdicts.push({
        id: "lto", title: "FDA License to Operate (LTO)", answer: "Usually not — but the products you sell must already be FDA-registered",
        detail: "A retailer selling pre-packaged food made and FDA-registered by others is normally licensed by the LGU, not by an FDA LTO. The manufacturer/importer you buy from must hold the LTO and the product CPR.",
        rule: { text: "This is the tool's reading of FDA scope; confirm with your LGU and the FDA. Selling unregistered processed food is a violation even for a retailer.", source: SRC.ra9711, verified: false }
      });
    }

    // Verdict 2 — Certificate of Product Registration (CPR)
    // CPR applies to processed, pre-packaged food PRODUCTS you manufacture or import for sale.
    var cprActivity = needsLto && (ltoActivity === "manufacturer" || ltoActivity === "importer");
    // A food-service business that answers it ALSO packs labelled products for sale (alsoPacks)
    // is, by that answer, selling pre-packaged labelled products — each needs a CPR. Treat
    // prepackaged as true for it so the CPR verdict can never contradict the LTO verdict, which
    // already licenses that same packing activity as a Food Manufacturer.
    var prepackaged = ans.prepackaged === true || alsoPacks;
    if (cprActivity && prepackaged) {
      out.verdicts.push({
        id: "cpr", title: "Certificate of Product Registration (CPR)", answer: "Required — one per product",
        detail: "Each processed, pre-packaged food product you " + (ltoActivity === "importer" ? "import" : "manufacture") +
          " for sale needs its own CPR, applied for through FDA eServices AFTER your LTO is approved. Product samples are no longer submitted; registration codes are emailed to your official company address.",
        rule: { text: "FDA Circular 2026-0002 moved processed-food registration to eServices and removed sample submission. CPR validity: initial 2–5 years, renewal 5 years (AO 2014-0029).", source: SRC.cprCircular, verified: true }
      });
      if (ans.dairy === true) {
        out.warnings.push("You marked a product as locally made milk or dairy. Locally made milk and dairy are OUTSIDE FDA Circular 2026-0002 and follow a different registration process — do not assume the eServices processed-food route applies. Check with the FDA.");
      }
    } else if (cprActivity && !prepackaged) {
      out.verdicts.push({
        id: "cpr", title: "Certificate of Product Registration (CPR)", answer: "Not for unpackaged / made-to-order food",
        detail: "CPR applies to processed food sold pre-packaged with a label. Food made to order and not sold as a labelled package does not get a CPR — but the moment you pre-package and label a product for sale, each such product needs one.",
        rule: { text: "FDA Circular 2026-0002 / AO 2014-0029 cover registration of pre-packaged processed food products.", source: SRC.cprCircular, verified: true }
      });
    } else {
      out.verdicts.push({
        id: "cpr", title: "Certificate of Product Registration (CPR)", answer: "You do not register products — your suppliers must",
        detail: "A CPR is held by the manufacturer or importer of a product, not by a trader, wholesaler, exporter, retailer or food-service business. Make sure every pre-packaged product you handle is covered by a valid CPR held by its manufacturer or importer.",
        rule: { text: "Registration of a processed-food product is the duty of its manufacturer or importer.", source: SRC.cprCircular, verified: true }
      });
    }

    // Verdict 3 — LGU sanitary + business permit (always, for any food handling)
    out.verdicts.push({
      id: "lgu", title: "LGU sanitary permit & business/mayor's permit", answer: "Required for every food business",
      detail: "Any business that handles, prepares, serves or sells food needs a sanitary permit and a business/mayor's permit from its Local Government Unit. This is separate from, and in addition to, any FDA licence.",
      rule: { text: "LGU sanitary and business permits are issued under the Sanitation Code and the Local Government Code; requirements and fees vary by LGU.", source: SRC.ra9711, verified: false }
    });

    // Documents + steps (only when an LTO is actually needed)
    if (needsLto) {
      out.documents = documentsFor({ ltoType: out.ltoType, structure: ans.structure, diffAddress: ans.diffAddress === true });
      out.steps = [
        "Register your business (DTI / SEC / CDA) and get your LGU business and sanitary permits.",
        "Gather the documents in the checklist below as PDFs, and make sure the email address you register works — FDA sends everything there.",
        "Apply for your FDA LTO on " + PORTAL + ": pick Food and your establishment type, accept the Declaration and Undertaking, upload the documents, then pay the system-generated Order of Payment.",
        "After the LTO is approved, register each pre-packaged product (CPR) on " + PORTAL + "; the FDA emails your registration codes to your company address."
      ];
      if (!cprActivity) out.steps.pop(); // traders/distributors/exporters don't file product CPRs themselves
    } else {
      out.steps = [
        "Register your business with the DTI (sole proprietor) or SEC/CDA.",
        "Apply for your LGU business/mayor's permit and sanitary permit — this is your main licence for a food-service or retail business.",
        "If you later make or pack labelled products for sale, come back: that activity needs an FDA LTO and a CPR per product."
      ];
      out.warnings.push("This tool found no FDA LTO requirement for your activity, but that is NOT a clearance. Confirm your status with your LGU and the FDA before you rely on it.");
    }

    return out;
  }

  /* ---- Renewal window ----
   * The tool NEVER computes a licence expiry date or fee (the validity period is
   * disputed while AO 2024-0016 is suspended). The user types the expiry printed on
   * their licence; this only works out when the 90-day renewal window opens.
   * Dates are plain YYYY-MM-DD and compared in UTC so no timezone shifts the day. */
  var DAY = 86400000;

  function parseISO(s) {
    if (typeof s !== "string") return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.trim());
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    var t = Date.UTC(y, mo - 1, d);
    var dt = new Date(t);
    // Reject impossible dates like 2026-02-30 that Date.UTC rolls over.
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
    return t;
  }

  function toISO(t) {
    var d = new Date(t);
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return d.getUTCFullYear() + "-" + p(d.getUTCMonth() + 1) + "-" + p(d.getUTCDate());
  }

  // windowDays defaults to 90 (law_check: renewal opens 90 days before expiry).
  function renewalWindow(expiryStr, todayStr, windowDays) {
    var days = (windowDays == null) ? 90 : windowDays;
    var expiry = parseISO(expiryStr);
    if (expiry === null) {
      return { error: "Enter the expiry date exactly as printed on your licence (year-month-day). This tool does not guess or compute an expiry date." };
    }
    var today = parseISO(todayStr);
    if (today === null) return { error: "Invalid reference date." };
    var open = expiry - days * DAY;
    var daysToExpiry = Math.round((expiry - today) / DAY);
    var status, message;
    if (today >= expiry) {
      status = "expired";
      message = "This licence expired on " + toISO(expiry) + " (" + Math.abs(daysToExpiry) + " day(s) ago). Operating on an expired licence is a violation — contact the FDA about re-application.";
    } else if (today >= open) {
      status = "open";
      message = "Renewal is open now. The window opened on " + toISO(open) + "; the licence expires on " + toISO(expiry) + " (in " + daysToExpiry + " day(s)). File the renewal before it expires.";
    } else {
      var daysToOpen = Math.round((open - today) / DAY);
      status = "not-yet";
      message = "Renewal opens on " + toISO(open) + " (in " + daysToOpen + " day(s)), 90 days before the " + toISO(expiry) + " expiry. You cannot shorten this window; note the date.";
    }
    return { status: status, openDate: toISO(open), expiryDate: toISO(expiry), daysToExpiry: daysToExpiry, windowDays: days, message: message };
  }

  return {
    ACTIVITIES: ACTIVITIES,
    STRUCTURES: STRUCTURES,
    SRC: SRC,
    PORTAL: PORTAL,
    assess: assess,
    documentsFor: documentsFor,
    renewalWindow: renewalWindow,
    parseISO: parseISO,
    toISO: toISO
  };
});
