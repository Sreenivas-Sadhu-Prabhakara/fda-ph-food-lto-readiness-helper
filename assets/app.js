/* FDA-PH Food LTO Readiness Helper — DOM glue over the pure engine in rules.js.
 * No network. All state stays in this browser (localStorage), on this device.
 * No inline style= is ever injected (strict CSP would drop it): sizing is by class.
 * Every value written into an <option> is explicit so a label can never be submitted.
 * Part of Open MSME. MIT. */
(function () {
  "use strict";
  var E = window.LTO;
  var KEY = "omsme-fda-lto-v1";

  function byId(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  // Local calendar date (the user's wall-clock day), taken at the moment it is read.
  function todayISO() {
    var d = new Date();
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }

  var doneDocs = [];

  /* ---------- build the form controls from the engine's data ---------- */
  function buildControls() {
    var acts = "";
    Object.keys(E.ACTIVITIES).forEach(function (k) {
      var a = E.ACTIVITIES[k];
      var sub = a.ltoType
        ? "FDA establishment type: " + esc(a.ltoType)
        : "Not an FDA-licensed establishment on its own.";
      acts += '<div class="opt">' +
        '<input type="radio" name="activity" id="act-' + k + '" value="' + k + '">' +
        '<label for="act-' + k + '">' + esc(a.label) +
        '<span class="sub">' + sub + "</span></label></div>";
    });
    byId("activity-opts").innerHTML = acts;

    var opts = '<option value="">— choose your business structure —</option>';
    Object.keys(E.STRUCTURES).forEach(function (k) {
      opts += '<option value="' + k + '">' + esc(E.STRUCTURES[k].label) + "</option>";
    });
    byId("structure").innerHTML = opts;
  }

  /* ---------- read / restore / save ---------- */
  function readAnswers() {
    var a = document.querySelector('input[name="activity"]:checked');
    return {
      activity: a ? a.value : "",
      packsLabelled: byId("packsLabelled").checked,
      prepackaged: byId("prepackaged").checked,
      dairy: byId("dairy").checked,
      structure: byId("structure").value,
      diffAddress: byId("diffAddress").checked,
      bizname: byId("bizname").value
    };
  }

  function applyState(s) {
    var a = s.a || {};
    if (a.activity) {
      var r = byId("act-" + a.activity);
      if (r) r.checked = true; // ignore an unknown saved id rather than trust it
    }
    byId("packsLabelled").checked = !!a.packsLabelled;
    byId("prepackaged").checked = !!a.prepackaged;
    byId("dairy").checked = !!a.dairy;
    if (a.structure && E.STRUCTURES[a.structure]) byId("structure").value = a.structure;
    byId("diffAddress").checked = !!a.diffAddress;
    byId("bizname").value = a.bizname || "";
    byId("expiry").value = typeof s.expiry === "string" ? s.expiry : "";
    byId("opamount").value = typeof s.op === "string" ? s.op : "";
    doneDocs = Array.isArray(s.done) ? s.done.slice() : [];
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        a: readAnswers(), expiry: byId("expiry").value, op: byId("opamount").value, done: doneDocs
      }));
    } catch (e) { /* storage disabled: tool still works, just won't persist */ }
  }

  /* ---------- rendering ---------- */
  function warnboxHtml(warnings) {
    return '<div class="warnbox"><b>Read carefully</b><ul>' +
      warnings.map(function (w) { return "<li>" + esc(w) + "</li>"; }).join("") + "</ul></div>";
  }

  function ruleHtml(rule) {
    var flag = rule.verified
      ? '<span class="flag ver">verified against source</span>'
      : "<span class=\"flag unver\">unverified — this tool's reading</span>";
    return '<div class="rule">' + flag + " " + esc(rule.text) +
      '<div class="src">Source: <a href="' + esc(rule.source.url) + '" target="_blank" rel="noopener">' +
      esc(rule.source.name) + "</a> (" + esc(rule.source.date) + ")</div></div>";
  }

  function verdictHtml(v) {
    var req = /^required/i.test(v.answer);
    return '<div class="verdict ' + (req ? "req" : "no") + '">' +
      '<div class="vhead"><span class="vtitle">' + esc(v.title) + '</span>' +
      '<span class="vans">' + esc(v.answer) + "</span></div>" +
      '<p class="vdetail">' + esc(v.detail) + "</p>" + ruleHtml(v.rule) + "</div>";
  }

  function renderNeed(res) {
    var html = "";
    if (res.warnings.length) html += warnboxHtml(res.warnings);
    res.verdicts.forEach(function (v) { html += verdictHtml(v); });
    byId("need-out").innerHTML = html;
  }

  function renderRenewal() {
    var box = byId("renewal-out");
    var expiry = byId("expiry").value;
    if (!expiry) {
      box.innerHTML = '<p class="empty">Enter the expiry date to see your renewal window.</p>';
      return;
    }
    var w = E.renewalWindow(expiry, todayISO());
    if (w.error) {
      box.innerHTML = '<div class="warnbox"><b>Check the date</b><ul><li>' + esc(w.error) + "</li></ul></div>";
      return;
    }
    var cls = w.status === "open" ? "open" : w.status === "expired" ? "expired" : "notyet";
    var label = w.status === "open" ? "Renewal open" : w.status === "expired" ? "Expired" : "Not open yet";
    box.innerHTML = '<span class="statuspill ' + cls + '">' + label + "</span>" +
      '<p class="prog">' + esc(w.message) + "</p>";
  }

  function updateDocProg() {
    var prog = byId("doc-prog");
    if (!prog) return;
    var boxes = byId("pack-out").querySelectorAll("input[data-doc]");
    var done = 0;
    for (var i = 0; i < boxes.length; i++) if (boxes[i].checked) done++;
    prog.textContent = done + " of " + boxes.length + " documents ready";
  }

  function renderPack(ans, res) {
    var box = byId("pack-out");
    if (res.notCovered) {
      box.innerHTML = '<div class="warnbox"><b>Nothing to prepare yet</b><ul><li>' +
        "Choose what your business does on the first tab. An empty pack does NOT mean you are exempt." +
        "</li></ul></div>";
      return;
    }
    var act = E.ACTIVITIES[ans.activity];
    var alsoPacks = ans.activity === "service" && ans.packsLabelled;
    var nameHtml = ans.bizname ? esc(ans.bizname) : '<span class="empty">(business name not set)</span>';

    var html = '<div class="note">This is a readiness checklist — not a filing, and not an FDA ' +
      "determination that you are licensed, compliant or exempt. Check every item against the current " +
      "requirements on eservices.fda.gov.ph before you file.</div>";

    html += "<h3>Summary</h3><dl>";
    html += "<dt>Business</dt><dd>" + nameHtml + "</dd>";
    html += "<dt>What you do</dt><dd>" + esc(act ? act.label : "") +
      (alsoPacks ? " <em>(and you also make or pack labelled products — treated as a Food Manufacturer)</em>" : "") + "</dd>";
    if (res.ltoType) html += "<dt>FDA establishment type</dt><dd>" + esc(res.ltoType) + "</dd>";
    res.verdicts.forEach(function (v) {
      html += "<dt>" + esc(v.title) + "</dt><dd>" + esc(v.answer) + "</dd>";
    });
    html += "</dl>";

    // Licence / renewal (echoed from the user's own documents — no arithmetic on the amount)
    var expiry = byId("expiry").value, op = byId("opamount").value;
    if (expiry || op) {
      html += "<h3>Your current licence</h3><dl>";
      if (expiry) {
        var w = E.renewalWindow(expiry, todayISO());
        html += "<dt>Expiry (from your licence)</dt><dd>" + esc(expiry) + "</dd>";
        if (!w.error) html += "<dt>Renewal window</dt><dd>" + esc(w.message) + "</dd>";
      }
      if (op) html += '<dt>FDA Order of Payment amount (as you typed it)</dt><dd class="amt">' +
        esc(op) + " <em>— shown exactly as entered; this tool did no arithmetic on it</em></dd>";
      html += "</dl>";
    }

    html += "<h3>Documents to prepare</h3>";
    if (res.documents.length) {
      html += '<p class="prog" id="doc-prog"></p><ul class="checklist">';
      res.documents.forEach(function (d) {
        var done = doneDocs.indexOf(d.id) >= 0;
        html += '<li class="' + (done ? "done" : "") + '">' +
          '<input type="checkbox" data-doc="' + esc(d.id) + '" id="dc-' + esc(d.id) + '"' + (done ? " checked" : "") + ">" +
          '<label for="dc-' + esc(d.id) + '"><span class="doc-label">' + esc(d.label) + "</span>" +
          '<span class="doc-note">' + esc(d.note) + "</span>" +
          '<span class="src">Source: <a href="' + esc(d.src.url) + '" target="_blank" rel="noopener">' +
          esc(d.src.name) + "</a></span></label></li>";
      });
      html += "</ul>";
    } else {
      html += '<p class="empty">No FDA LTO documents — your main licensing is with your LGU. See the steps below.</p>';
    }

    if (res.steps.length) {
      html += "<h3>Steps</h3><ol>";
      res.steps.forEach(function (s) { html += "<li>" + esc(s) + "</li>"; });
      html += "</ol>";
    }

    box.innerHTML = html;
    updateDocProg();
  }

  function render() {
    var ans = readAnswers();
    save();
    byId("q-also").hidden = ans.activity !== "service";
    var res = E.assess(ans);
    renderNeed(res);
    renderRenewal();
    renderPack(ans, res);
  }

  /* ---------- tabs ---------- */
  function wireTabs() {
    var tabs = [].slice.call(document.querySelectorAll("[data-tab]"));
    tabs.forEach(function (t) {
      t.addEventListener("click", function () {
        tabs.forEach(function (x) {
          var on = x === t;
          x.setAttribute("aria-selected", on ? "true" : "false");
          var panel = document.getElementById(x.getAttribute("aria-controls"));
          if (panel) panel.hidden = !on;
        });
        render();
      });
    });
  }

  /* ---------- events ---------- */
  function wireEvents() {
    var form = byId("biz");
    form.addEventListener("change", function (e) {
      // Clear the dependent "also packs" answer when the activity it depends on changes away.
      if (e.target && e.target.name === "activity" && e.target.value !== "service") {
        byId("packsLabelled").checked = false;
      }
      render();
    });
    form.addEventListener("input", render); // text fields (business name)

    byId("expiry").addEventListener("change", render);
    byId("opamount").addEventListener("input", render);

    byId("reset").addEventListener("click", function () {
      form.reset();                       // radios/checkboxes off, structure back to placeholder
      byId("expiry").value = "";
      byId("opamount").value = "";
      doneDocs = [];
      try { localStorage.removeItem(KEY); } catch (e) {}
      render();
    });

    // Document checklist is interactive but cosmetic: toggling does not re-render (keeps focus).
    byId("pack-out").addEventListener("change", function (e) {
      var id = e.target && e.target.getAttribute("data-doc");
      if (!id) return;
      if (e.target.checked) { if (doneDocs.indexOf(id) < 0) doneDocs.push(id); }
      else doneDocs = doneDocs.filter(function (x) { return x !== id; });
      var li = e.target.closest("li");
      if (li) li.classList.toggle("done", e.target.checked);
      updateDocProg();
      save();
    });

    byId("print").addEventListener("click", function () {
      document.body.classList.add("printing");
      window.print();
    });
    window.addEventListener("afterprint", function () {
      document.body.classList.remove("printing");
    });
  }

  /* ---------- init ---------- */
  buildControls();
  try {
    var raw = localStorage.getItem(KEY);
    if (raw) { var s = JSON.parse(raw); if (s && typeof s === "object") applyState(s); }
  } catch (e) { /* ignore a corrupt stored blob; start fresh */ }
  wireTabs();
  wireEvents();
  render();
})();
