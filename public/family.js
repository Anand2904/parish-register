/*
 * Family portal: what a parishioner sees after signing in.
 * Only their own family card, members, monthly offerings and receipts — the database
 * rules (firestore.rules) refuse everything else for a "family" account.
 */
(function () {
  "use strict";
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = n => String(n).padStart(2, "0");
  const today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
  const curMonth = () => { const d = today(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
  const parseD = s => { if (!s) return null; const [y, m, d] = String(s).split("-").map(Number); return y && m && d ? new Date(y, m - 1, d) : null; };
  const age = s => { const d = parseD(s); if (!d) return null; const t = today(); let a = t.getFullYear() - d.getFullYear(); if (t.getMonth() < d.getMonth() || (t.getMonth() === d.getMonth() && t.getDate() < d.getDate())) a--; return a; };
  const addMonths = (ym, k) => { let [y, m] = ym.split("-").map(Number); m += k; y += Math.floor((m - 1) / 12); m = ((m - 1) % 12 + 12) % 12 + 1; return `${y}-${pad(m)}`; };
  const isActive = m => !m.status || m.status === "Active";

  /* ---------- English / Tamil ---------- */
  const TA = {
    "Family portal": "குடும்ப இணையப் பக்கம்", "Sign out": "வெளியேறு", "Language": "மொழி",
    "Family card": "குடும்ப அட்டை", "Anbiyam": "அன்பியம்", "Address": "முகவரி", "Phone": "தொலைபேசி",
    "Members": "உறுப்பினர்கள்", "Primary member": "முதன்மை உறுப்பினர்", "years": "வயது",
    "Baptized": "திருமுழுக்கு பெற்றவர்", "Not baptized": "திருமுழுக்கு பெறவில்லை", "Holy Communion": "புது நன்மை",
    "Confirmed": "உறுதிப்பூசுதல் பெற்றவர்", "Married on": "திருமண நாள்", "Born": "பிறந்த நாள்",
    "Monthly offering": "மாதக் காணிக்கை", "Committed": "உறுதியளித்தது", "per month since": "மாதத்திற்கு, தொடக்கம்",
    "Expected so far": "இதுவரை செலுத்த வேண்டியது", "Paid so far": "இதுவரை செலுத்தியது", "Balance due": "நிலுவைத் தொகை", "Ahead by": "முன்கூட்டியே செலுத்தியது",
    "Paid": "செலுத்தப்பட்டது", "Partial": "பகுதி", "Due": "நிலுவை", "Upcoming": "வரவிருக்கிறது", "Not yet committed": "இன்னும் உறுதியளிக்கவில்லை",
    "Receipts": "ரசீதுகள்", "Receipt": "ரசீது", "For month": "மாதம்", "Received on": "பெற்ற நாள்", "Method": "முறை", "Amount": "தொகை",
    "Download": "பதிவிறக்கு", "Cancelled": "ரத்து செய்யப்பட்டது", "No offerings recorded yet.": "இதுவரை காணிக்கை பதிவு இல்லை.",
    "Pay by UPI": "UPI மூலம் செலுத்த", "Scan with Google Pay, PhonePe, Paytm or any UPI app.": "Google Pay, PhonePe, Paytm அல்லது எந்த UPI செயலியிலும் ஸ்கேன் செய்யவும்.",
    "Open UPI app": "UPI செயலியைத் திற", "After you pay, the parish office records it and the receipt appears here.": "நீங்கள் செலுத்திய பின், பங்கு அலுவலகம் பதிவு செய்ததும் ரசீது இங்கே தோன்றும்.",
    "Something looks wrong? Please contact the parish office.": "ஏதேனும் தவறாக உள்ளதா? பங்கு அலுவலகத்தைத் தொடர்பு கொள்ளவும்.",
    "Loading your family card…": "உங்கள் குடும்ப அட்டை ஏற்றப்படுகிறது…",
    "Your family card couldn't be loaded. Please contact the parish office.": "உங்கள் குடும்ப அட்டையை ஏற்ற முடியவில்லை. பங்கு அலுவலகத்தைத் தொடர்பு கொள்ளவும்.",
    "Year": "ஆண்டு", "This family has left the parish.": "இந்தக் குடும்பம் பங்கிலிருந்து விலகியுள்ளது."
  };
  let lang = "en";
  try { lang = localStorage.getItem("fp-lang") || "en"; } catch (e) {}
  const t = s => (lang === "ta" && TA[s]) || s;

  const css = `
  body.portal > header.top, body.portal > main#app, body.portal > #tip { display:none !important }
  #fp{max-width:980px;margin:0 auto;padding:18px max(16px,env(safe-area-inset-left,0px)) 64px;display:grid;gap:20px}
  #fp .top{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;justify-content:space-between;border-bottom:1px solid var(--line);padding-bottom:14px}
  #fp .brand{display:flex;gap:10px;align-items:center;min-width:0}
  #fp .brand small{display:block;color:var(--muted);font-size:.78rem}
  #fp .acct{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:.82rem;color:var(--muted)}
  #fp .acct select{width:auto;padding:4px 8px}
  #fp .who{font-family:var(--f-display);font-size:1.5rem;margin:0}
  #fp .kv2{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px 20px}
  #fp .mem{display:flex;gap:12px;align-items:flex-start;border:1px solid var(--line);border-radius:var(--r);padding:12px;background:var(--surface)}
  #fp .mem .photo{width:62px}
  #fp .chips{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}
  #fp .yr{display:flex;gap:8px;align-items:center}
  #fp .yr select{width:auto}
  #fp .pay{display:flex;gap:18px;flex-wrap:wrap;align-items:center}
  #fp td .small{padding:3px 8px}
  #fp .mcell{min-width:0;overflow:hidden}
  #fp .mcell .chip{justify-self:start;font-size:.7rem;padding:0 6px}`;

  const S = { fam: null, pays: [], church: {}, year: today().getFullYear(), err: "", ctx: null };

  function start(ctx) {
    S.ctx = ctx;
    const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    document.body.classList.add("portal");
    document.querySelectorAll("dialog[open]").forEach(d => d.close());
    let root = document.getElementById("fp");
    if (!root) { root = document.createElement("div"); root.id = "fp"; document.body.prepend(root); }
    root.addEventListener("click", onClick); root.addEventListener("change", onChange);
    draw();
    const { fs, familyId } = ctx;
    fs.collection("families").doc(familyId).onSnapshot(s => { S.fam = s.exists ? { id: s.id, ...s.data() } : null; if (!s.exists) S.err = "Your family card couldn't be loaded. Please contact the parish office."; draw(); },
      () => { S.err = "Your family card couldn't be loaded. Please contact the parish office."; draw(); });
    fs.collection("payments").where("familyId", "==", familyId).onSnapshot(s => { S.pays = s.docs.map(d => ({ id: d.id, ...d.data() })); draw(); }, () => {});
    fs.collection("settings").doc("church").onSnapshot(s => { S.church = s.exists ? s.data() : {}; draw(); }, () => {});
  }

  const money = n => (S.church.currency || "₹") + (Number(n) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const monthLabel = (ym, long) => { const [y, m] = ym.split("-").map(Number); return new Date(y, m - 1, 1).toLocaleDateString(lang === "ta" ? "ta-IN" : "en-IN", { month: long ? "long" : "short", year: "numeric" }); };
  const fmtD = s => { const d = parseD(s); return d ? d.toLocaleDateString(lang === "ta" ? "ta-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—"; };
  const live = () => S.pays.filter(p => !p.cancelled);
  const paidFor = ym => live().reduce((s, p) => (p.month === ym ? s + (+p.amount || 0) : s), 0);
  function monthStatus(ym) {
    const f = S.fam, pledge = +f.pledge || 0;
    if (!pledge) return "none";
    if (f.pledgeSince && ym < f.pledgeSince) return "na";
    const paid = paidFor(ym);
    if (paid >= pledge) return "paid"; if (paid > 0) return "partial";
    return ym > curMonth() ? "future" : "due";
  }
  function ledger() {
    const f = S.fam, pledge = +f.pledge || 0, end = curMonth(), start = f.pledgeSince || end;
    const [ys, ms] = start.split("-").map(Number), [ye, me2] = end.split("-").map(Number);
    const months = Math.max(0, (ye - ys) * 12 + (me2 - ms) + 1);
    const paid = live().filter(p => p.month >= start && p.month <= end).reduce((s, p) => s + (+p.amount || 0), 0);
    return { expected: months * pledge, paid, balance: months * pledge - paid };
  }
  // Months before the commitment or still to come are shown by their dashed border only.
  const chip = st => ({ paid: `<span class="chip good">${t("Paid")}</span>`, partial: `<span class="chip warn">${t("Partial")}</span>`, due: `<span class="chip bad">${t("Due")}</span>` })[st] || "";
  function ordered(f) {
    const rank = m => m.primary ? 0 : m.relation === "Head" ? 1 : m.relation === "Spouse" ? 2 : ["Son", "Daughter"].includes(m.relation) ? 3 : 4;
    return (f.members || []).filter(isActive).slice().sort((a, b) => rank(a) - rank(b) || String(a.dob || "").localeCompare(String(b.dob || "")));
  }
  const initials = n => String(n || "?").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();

  function draw() {
    const root = document.getElementById("fp"); if (!root) return;
    const church = S.church.name || window.PARISH_NAME || "Parish Family Register";
    const head = `<div class="top"><div class="brand"><svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><rect width="30" height="30" rx="8" fill="var(--accent)"/><path d="M15 6v18M9 12h12" stroke="var(--accent-ink)" stroke-width="2.6" stroke-linecap="round"/></svg>
      <div><h1>${esc(church)}</h1><small>${t("Family portal")}</small></div></div>
      <div class="acct"><label>${t("Language")} <select id="fp-lang"><option value="en"${lang === "en" ? " selected" : ""}>English</option><option value="ta"${lang === "ta" ? " selected" : ""}>தமிழ்</option></select></label>
      <span>${esc(S.ctx.me.email)}</span><button type="button" data-fp="out">${t("Sign out")}</button></div></div>`;
    if (S.err && !S.fam) { root.innerHTML = head + `<div class="panel empty"><p>${t(S.err)}</p></div>`; return; }
    if (!S.fam) { root.innerHTML = head + `<div class="panel empty"><p>${t("Loading your family card…")}</p></div>`; return; }
    const f = S.fam, L = ledger(), y = S.year, months = Array.from({ length: 12 }, (_, i) => `${y}-${pad(i + 1)}`);
    const years = [...new Set([today().getFullYear(), ...S.pays.map(p => +String(p.month || "").slice(0, 4)).filter(Boolean)])].sort((a, b) => b - a);
    const pays = S.pays.slice().sort((a, b) => String(b.month).localeCompare(String(a.month)) || String(b.paidOn || "").localeCompare(String(a.paidOn || "")));
    const upi = S.church.upiId, due = Math.max(+f.pledge || 0, L.balance > 0 ? L.balance : 0);
    root.innerHTML = head + `
      ${f.status === "Left" ? `<div class="note">${t("This family has left the parish.")}</div>` : ""}
      <div class="panel" style="display:grid;gap:12px">
        <div><div class="label">${t("Family card")} · <span class="mono">${esc(f.code || f.id)}</span></div><h2 class="who">${esc(f.name)}</h2></div>
        <div class="kv2">
          <div><div class="label">${t("Anbiyam")}</div>${esc(f.zone || "—")}</div>
          <div><div class="label">${t("Phone")}</div>${esc(f.phone || "—")}</div>
          <div style="grid-column:span 2;min-width:0"><div class="label">${t("Address")}</div>${esc(f.address || "—")}</div>
        </div>
      </div>
      <div style="display:grid;gap:10px"><h3>${t("Members")}</h3>
        <div class="members">${ordered(f).map(m => { const a = age(m.dob); return `<div class="mem">
          <div class="photo">${m.photoId ? `<img src="/_blob/${esc(m.photoId)}" alt="">` : esc(initials(m.name))}</div>
          <div style="min-width:0"><b>${esc(m.name)}</b><div class="muted" style="font-size:.82rem">${esc(m.relation || "")}${a != null ? ` · ${a} ${t("years")}` : ""}${m.primary ? ` · ${t("Primary member")}` : ""}</div>
            ${m.dob ? `<div class="muted" style="font-size:.8rem">${t("Born")}: ${fmtD(m.dob)}</div>` : ""}
            ${m.marriageDate ? `<div class="muted" style="font-size:.8rem">${t("Married on")}: ${fmtD(m.marriageDate)}</div>` : ""}
            <div class="chips">${m.baptized === "yes" ? `<span class="chip good">${t("Baptized")}</span>` : `<span class="chip off">${t("Not baptized")}</span>`}${m.communion === "yes" ? `<span class="chip good">${t("Holy Communion")}</span>` : ""}${m.confirmed === "yes" ? `<span class="chip good">${t("Confirmed")}</span>` : ""}</div></div></div>`; }).join("")}</div>
      </div>
      <div class="panel" style="display:grid;gap:14px">
        <div class="section-head"><div><h3>${t("Monthly offering")}</h3><div class="muted" style="font-size:.85rem">${t("Committed")}: <b>${money(f.pledge)}</b> ${t("per month since")} ${f.pledgeSince ? esc(monthLabel(f.pledgeSince, true)) : "—"}</div></div>
          <label class="yr">${t("Year")} <select id="fp-year">${years.map(v => `<option${v === y ? " selected" : ""}>${v}</option>`).join("")}</select></label></div>
        <div class="stats">
          <div class="stat"><span class="label">${t("Expected so far")}</span><b>${money(L.expected)}</b></div>
          <div class="stat"><span class="label">${t("Paid so far")}</span><b>${money(L.paid)}</b></div>
          <div class="stat"><span class="label">${L.balance > 0 ? t("Balance due") : t("Ahead by")}</span><b style="color:${L.balance > 0 ? "var(--bad)" : "var(--good)"}">${money(Math.abs(L.balance))}</b></div>
        </div>
        <div class="months">${months.map(ym => { const st = monthStatus(ym), p = paidFor(ym); return `<div class="mcell ${st}"><b>${esc(monthLabel(ym).split(" ")[0])}</b><span class="num">${p ? money(p) : "—"}</span>${chip(st)}</div>`; }).join("")}</div>
      </div>
      ${upi ? `<div class="panel pay"><div class="qr-box"><div id="fp-qr" role="img" aria-label="UPI QR code"></div></div>
        <div style="display:grid;gap:6px;min-width:0;flex:1"><h3>${t("Pay by UPI")}</h3><span class="mono" style="overflow-wrap:anywhere">${esc(upi)}</span>
          <b class="num" style="font-family:var(--f-display);font-size:1.5rem">${money(due)}</b>
          <span class="muted" style="font-size:.85rem">${t("Scan with Google Pay, PhonePe, Paytm or any UPI app.")}</span>
          <div><a class="btn" id="fp-upi" style="text-decoration:none">${t("Open UPI app")}</a></div>
          <span class="muted" style="font-size:.8rem">${t("After you pay, the parish office records it and the receipt appears here.")}</span></div></div>` : ""}
      <div style="display:grid;gap:10px"><h3>${t("Receipts")}</h3>
        ${pays.length ? `<div class="tbl-wrap"><table><thead><tr><th>${t("Receipt")}</th><th>${t("For month")}</th><th>${t("Received on")}</th><th>${t("Method")}</th><th class="r">${t("Amount")}</th><th></th></tr></thead><tbody>
          ${pays.map(p => `<tr class="${p.cancelled ? "cancelled" : ""}"><td class="mono">${esc(p.receipt || "")}</td><td>${esc(monthLabel(p.month))}</td><td>${fmtD(p.paidOn)}</td><td>${esc(p.method || "")}</td><td class="r num">${money(p.amount)}</td>
            <td class="r keep">${p.cancelled ? `<span class="chip off">${t("Cancelled")}</span>` : `<button type="button" class="small" data-fp="pdf" data-id="${esc(p.id)}">${t("Download")}</button>`}</td></tr>`).join("")}
        </tbody></table></div>` : `<p class="muted">${t("No offerings recorded yet.")}</p>`}
      </div>
      <p class="muted" style="font-size:.85rem;margin:0">${t("Something looks wrong? Please contact the parish office.")}</p>`;
    if (upi) {
      const note = `Offering ${f.code || f.id} ${monthLabel(curMonth())}`;
      const link = `upi://pay?pa=${encodeURIComponent(upi)}&pn=${encodeURIComponent(S.church.upiName || church)}&am=${due}&cu=INR&tn=${encodeURIComponent(note)}`;
      root.querySelector("#fp-upi").href = link;
      try { new QRCode(root.querySelector("#fp-qr"), { text: link, width: 200, height: 200, correctLevel: QRCode.CorrectLevel.M }); } catch (e) {}
    }
  }

  function onChange(e) {
    if (e.target.id === "fp-year") { S.year = +e.target.value; draw(); }
    if (e.target.id === "fp-lang") { lang = e.target.value; try { localStorage.setItem("fp-lang", lang); } catch (x) {} draw(); }
  }
  function onClick(e) {
    const b = e.target.closest("[data-fp]"); if (!b) return;
    if (b.dataset.fp === "out") S.ctx.signOut();
    if (b.dataset.fp === "pdf") { const p = S.pays.find(x => x.id === b.dataset.id); if (p) receiptPdf(p); }
  }

  function receiptPdf(p) {
    const { jsPDF } = window.jspdf; const doc = new jsPDF({ unit: "mm", format: "a5" });
    const f = S.fam, c = S.church, W = 148; let y = 18;
    const rs = n => "Rs. " + (Number(n) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
    // The PDF font has no Tamil letters, so the receipt is always in English.
    const dEn = s => { const d = parseD(s); return d ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "-"; };
    const mEn = ym => { const [yy, mm] = ym.split("-").map(Number); return new Date(yy, mm - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" }); };
    doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.text(c.name || "Parish", W / 2, y, { align: "center" }); y += 6;
    doc.setFont("helvetica", "normal"); doc.setFontSize(9);
    if (c.address) { doc.splitTextToSize(c.address, 120).forEach(l => { doc.text(l, W / 2, y, { align: "center" }); y += 4.5; }); }
    y += 3; doc.setDrawColor(29, 92, 85); doc.setLineWidth(0.6); doc.line(14, y, W - 14, y); y += 9;
    doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.text("OFFERING RECEIPT", W / 2, y, { align: "center" }); y += 10;
    doc.setFontSize(10);
    const row = (k, v) => { doc.setFont("helvetica", "normal"); doc.text(k, 18, y); doc.setFont("helvetica", "bold"); doc.text(String(v || "-"), 62, y); y += 7.5; };
    row("Receipt no.", p.receipt); row("Received on", dEn(p.paidOn)); row("Family", `${f.name} (${f.code || f.id})`);
    row("Offering for", mEn(p.month)); row("Method", p.method + (p.ref ? ` (${p.ref})` : "")); row("Amount", rs(p.amount));
    y += 6; doc.setFont("helvetica", "italic"); doc.setFontSize(10); doc.text("Thank you for your offering. May God bless your family.", W / 2, y, { align: "center" });
    y += 14; doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(110);
    doc.text("Copy downloaded from the family portal. This receipt was issued by the parish office.", W / 2, y, { align: "center" });
    doc.save(`${p.receipt || "receipt"}.pdf`);
  }

  window.FamilyPortal = { start };
})();
