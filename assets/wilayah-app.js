(function () {
  "use strict";

  const W = window.WilayahEngine;
  if (!W) {
    alert("Gagal memuat mesin pemeriksa wilayah.");
    return;
  }

  const $ = (id) => document.getElementById(id);
  const dropzone = $("dropzone");
  const fileInput = $("fileInput");
  const fileSelectedBar = $("fileSelectedBar");
  const selectedFileName = $("selectedFileName");
  const selectedFileSize = $("selectedFileSize");
  const inspectError = $("inspectError");
  const sectionCheck = $("sectionCheck");
  const sectionOutput = $("sectionOutput");
  const checkBadge = $("checkBadge");
  const checkAlerts = $("checkAlerts");
  const comboBody = $("comboBody");
  const comboEmpty = $("comboEmpty");
  const applyHint = $("applyHint");
  const applyError = $("applyError");
  const applyResult = $("applyResult");
  const btnApply = $("btnApply");
  const btnCsv = $("btnCsv");

  const STATUS_TAG = {
    ok: ["tag-ok", "Sesuai"],
    fix: ["tag-fix", "Perbaiki"],
    fuzzy: ["tag-warn", "Periksa"],
    empty: ["tag-danger", "Kosong"],
    unknown: ["tag-danger", "Tak dikenali"],
  };

  let analysis = null;
  let keputusan = [];
  let filter = "todo";
  let optionsHtml = { kab: "", prov: "" };

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  const fmt = (n) => Number(n || 0).toLocaleString("id-ID");
  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function download(blob, fileName) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  // Opsi pilihan manual, dibangun sekali.
  (function buildOptions() {
    const groups = new Map();
    for (const k of W.kabkota) {
      if (!groups.has(k.kodeProv)) groups.set(k.kodeProv, []);
      groups.get(k.kodeProv).push(k);
    }
    let kab = '<option value="">— Biarkan nilai asli —</option>';
    for (const p of W.provinsi) {
      kab += `<optgroup label="${esc(p.nama)}">`;
      for (const k of groups.get(p.kode) || []) {
        kab += `<option value="${esc(k.kode)}">${esc(k.nama)}</option>`;
      }
      kab += "</optgroup>";
    }
    let prov = '<option value="">— Biarkan nilai asli —</option>';
    for (const p of W.provinsi) prov += `<option value="${esc(p.kode)}">${esc(p.nama)}</option>`;
    optionsHtml = { kab, prov };
    const ref = window.WilayahRef;
    $("refTag").textContent = `${W.provinsi.length} prov · ${W.kabkota.length} kab/kota`;
    $("footRef").textContent = `Acuan: ${ref.sumber}`;
  })();

  function defaultKeputusan(c) {
    if (!c.saran) return null;
    if (c.status === "empty" || c.status === "unknown") return null;
    return { ...c.saran, manual: false };
  }

  function finalOf(i) {
    const c = analysis.combos[i];
    const k = keputusan[i];
    return {
      wadmpr: k && k.wadmpr != null ? k.wadmpr : c.wadmprAsal,
      wadmkk: k && k.wadmkk != null ? k.wadmkk : c.wadmkkAsal,
    };
  }

  function isTodo(c) {
    return c.status !== "ok";
  }

  // ── Render ─────────────────────────────────────────────────

  function renderSummary() {
    const combos = analysis.combos;
    const sum = { ok: 0, saran: 0, unknown: 0, cOk: 0, cTodo: 0 };
    for (const c of combos) {
      if (c.status === "ok") {
        sum.ok += c.jumlah;
        sum.cOk++;
      } else {
        sum.cTodo++;
        if (c.status === "fix" || c.status === "fuzzy") sum.saran += c.jumlah;
        else sum.unknown += c.jumlah;
      }
    }
    const total = analysis.info.numRecords;
    const pct = (n) => (total ? `${Math.round((n / total) * 100)}%` : "0%");
    $("mRows").textContent = fmt(total);
    $("mRowsSub").textContent = `${fmt(combos.length)} kombinasi unik`;
    $("mOk").textContent = fmt(sum.ok);
    $("mOkSub").textContent = `${pct(sum.ok)} bidang`;
    $("mFix").textContent = fmt(sum.saran);
    const nFuzzy = combos.filter((c) => c.status === "fuzzy").length;
    $("mFixSub").textContent = nFuzzy ? `${fmt(nFuzzy)} kombinasi perlu dicek` : "semua pasti cocok";
    $("mUnknown").textContent = fmt(sum.unknown);
    $("mUnknownSub").textContent = sum.unknown ? "pilih manual" : "tidak ada";

    $("cntTodo").textContent = fmt(sum.cTodo);
    $("cntOk").textContent = fmt(sum.cOk);
    $("cntAll").textContent = fmt(combos.length);
    const beda = combos.filter((c) => c.provinsiTidakCocok);
    const bedaBidang = beda.reduce((n, c) => n + c.jumlah, 0);
    $("cntBeda").textContent = fmt(beda.length);
    $("segBeda").classList.toggle("hidden", beda.length === 0);

    if (sum.cTodo === 0) {
      checkBadge.className = "tag tag-ok";
      checkBadge.textContent = "Semua sesuai";
    } else if (sum.unknown > 0) {
      checkBadge.className = "tag tag-danger";
      checkBadge.textContent = "Ada yang tak dikenali";
    } else {
      checkBadge.className = "tag tag-warn";
      checkBadge.textContent = "Perlu diperbaiki";
    }

    const alerts = [];
    if (!analysis.fieldPr) {
      alerts.push(["warn", "Kolom WADMPR tidak ada", "Hanya <code>WADMKK</code> yang diperiksa dan dikoreksi. Provinsi hanya dipakai sebagai petunjuk."]);
    }
    if (!analysis.fieldKk) {
      alerts.push(["warn", "Kolom WADMKK tidak ada", "Hanya <code>WADMPR</code> yang diperiksa dan dikoreksi."]);
    }
    if (beda.length > 0) {
      alerts.push([
        "danger",
        `${fmt(beda.length)} kombinasi (${fmt(bedaBidang)} bidang): kab/kota tidak berada di provinsinya`,
        "WADMKK pada baris berlabel <strong>Beda provinsi</strong> terdaftar di provinsi lain dari WADMPR yang ditulis. Saran default mengikuti kab/kota (provinsi diganti). Jika justru kab/kota yang salah, ganti lewat <strong>Ubah</strong>. Lihat saringan <strong>Beda provinsi</strong>.",
      ]);
    }
    if (sum.cTodo === 0) {
      alerts.push(["ok", "Seluruh WADMPR/WADMKK sudah sesuai tabel acuan", `Semua ${fmt(total)} bidang sudah memakai nama yang persis sama dengan tabel. Tidak perlu dikoreksi.`]);
    } else if (nFuzzy > 0) {
      alerts.push(["warn", `${fmt(nFuzzy)} saran berdasarkan kemiripan`, "Baris berlabel <strong>Periksa</strong> sudah diisi saran terdekat, tetapi tidak pasti. Cek dan ubah lewat tombol <strong>Ubah</strong> bila salah."]);
    }
    checkAlerts.innerHTML = alerts
      .map(([t, title, body]) => `<div class="callout callout-${t}"><div class="callout-title">${title}</div><div>${body}</div></div>`)
      .join("");
  }

  function reasonList(c) {
    const items = [];
    const push = (label, arr) => {
      for (const a of arr || []) items.push(`<li><span class="rs-lbl">${label}</span>${esc(a)}</li>`);
    };
    if (analysis.fieldPr) push("PR", c.wadmpr.alasan);
    if (analysis.fieldKk) push("KK", c.wadmkk.alasan);
    const kand = (c.wadmkk.kandidat || c.wadmpr.kandidat || []).filter((k) => k.score >= 0.6);
    if (c.status === "unknown" && kand.length) {
      items.push(
        `<li><span class="rs-lbl">≈</span>Terdekat: ${kand
          .map((k) => `${esc(k.nama)} (${Math.round(k.score * 100)}%)`)
          .join(", ")}</li>`
      );
    }
    return items.length ? `<ul class="reasons">${items.join("")}</ul>` : "";
  }

  function valueLine(label, asal, akhir, show) {
    if (!show) return "";
    const changed = akhir !== asal;
    return `<div class="val-line"><span class="val-lbl">${label}</span><span class="val${changed ? " is-old" : ""}">${
      asal ? esc(asal) : '<em class="val-empty">(kosong)</em>'
    }</span></div>`;
  }

  function finalLine(label, asal, akhir, show) {
    if (!show) return "";
    const changed = akhir !== asal;
    return `<div class="val-line"><span class="val-lbl">${label}</span><span class="val${changed ? " is-new" : ""}">${
      akhir ? esc(akhir) : '<em class="val-empty">(kosong)</em>'
    }</span></div>`;
  }

  function rowHtml(i) {
    const c = analysis.combos[i];
    const k = keputusan[i];
    const f = finalOf(i);
    const [tagCls, tagTxt] =
      k && k.manual
        ? ["tag", "Dipilih manual"]
        : c.provinsiTidakCocok
          ? ["tag-warn", "Beda provinsi"]
          : STATUS_TAG[c.status];
    const hasPr = Boolean(analysis.fieldPr);
    const hasKk = Boolean(analysis.fieldKk);
    return `
      <td class="mono num">${fmt(c.jumlah)}</td>
      <td>
        ${valueLine("PR", c.wadmprAsal, f.wadmpr, hasPr)}
        ${valueLine("KK", c.wadmkkAsal, f.wadmkk, hasKk)}
      </td>
      <td>
        ${
          !k && c.status !== "ok"
            ? '<div class="val-kept">Belum ada saran — nilai asli dibiarkan.</div>'
            : finalLine("PR", c.wadmprAsal, f.wadmpr, hasPr) + finalLine("KK", c.wadmkkAsal, f.wadmkk, hasKk)
        }
        <div class="pick-slot"><button type="button" class="link-btn" data-edit="${i}">${!k && c.status !== "ok" ? "Pilih manual" : "Ubah"}</button></div>
      </td>
      <td>
        <span class="tag ${tagCls}">${tagTxt}</span>
        ${reasonList(c)}
      </td>`;
  }

  function renderTable() {
    const rows = analysis.sortedIdx.filter((i) => {
      const c = analysis.combos[i];
      if (filter === "todo") return isTodo(c);
      if (filter === "ok") return !isTodo(c);
      if (filter === "beda") return c.provinsiTidakCocok;
      return true;
    });
    comboBody.innerHTML = rows
      .map((i) => `<tr data-row="${i}" class="st-${analysis.combos[i].status}">${rowHtml(i)}</tr>`)
      .join("");
    comboEmpty.classList.toggle("hidden", rows.length > 0);
    document.querySelectorAll(".seg-btn[data-filter]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.filter === filter);
      b.setAttribute("aria-selected", b.dataset.filter === filter ? "true" : "false");
    });
  }

  function refreshRow(i) {
    const tr = comboBody.querySelector(`tr[data-row="${i}"]`);
    if (tr) tr.innerHTML = rowHtml(i);
    renderApplyHint();
  }

  function renderApplyHint() {
    const plan = W.planRowValues(analysis, keputusan);
    applyHint.textContent = plan.rowsChanged
      ? `${fmt(plan.rowsChanged)} bidang akan diubah · kolom lain tidak disentuh.`
      : "Tidak ada nilai yang akan diubah.";
    applyResult.classList.add("hidden");
  }

  function openPicker(i, slot) {
    const mode = analysis.fieldKk ? "kab" : "prov";
    const sel = document.createElement("select");
    sel.className = "pick-select";
    sel.innerHTML = optionsHtml[mode];
    const k = keputusan[i];
    if (k) {
      if (mode === "kab" && k.kode) sel.value = k.kode;
      if (mode === "prov") {
        const p = W.provinsi.find((x) => x.nama === k.wadmpr);
        if (p) sel.value = p.kode;
      }
    }
    sel.addEventListener("change", () => {
      if (!sel.value) {
        keputusan[i] = null;
      } else if (mode === "kab") {
        const ref = W.kabByKode.get(sel.value);
        keputusan[i] = { kode: ref.kode, wadmpr: ref.provinsi, wadmkk: ref.nama, manual: true };
      } else {
        const p = W.provinsi.find((x) => x.kode === sel.value);
        keputusan[i] = { kode: null, wadmpr: p.nama, wadmkk: null, manual: true };
      }
      refreshRow(i);
    });
    sel.addEventListener("blur", () => setTimeout(() => refreshRow(i), 150));
    slot.innerHTML = "";
    slot.appendChild(sel);
    sel.focus();
  }

  // ── Alur ───────────────────────────────────────────────────

  function resetAll() {
    analysis = null;
    keputusan = [];
    fileInput.value = "";
    dropzone.classList.remove("hidden");
    fileSelectedBar.classList.add("hidden");
    inspectError.classList.add("hidden");
    sectionCheck.classList.add("hidden");
    sectionOutput.classList.add("hidden");
  }

  async function handleFile(file) {
    if (!file) return;
    if (!/\.zip$/i.test(file.name)) {
      inspectError.innerHTML =
        "<div class='callout-title'>Format tidak didukung</div><div>Pilih file <code>.zip</code> yang berisi Shapefile.</div>";
      inspectError.classList.remove("hidden");
      return;
    }
    inspectError.classList.add("hidden");
    sectionCheck.classList.add("hidden");
    sectionOutput.classList.add("hidden");
    applyError.classList.add("hidden");
    applyResult.classList.add("hidden");
    selectedFileName.textContent = file.name;
    selectedFileSize.textContent = `${formatBytes(file.size)} — membaca isi ZIP secara lokal...`;
    dropzone.classList.add("hidden");
    fileSelectedBar.classList.remove("hidden");

    try {
      const buf = await file.arrayBuffer();
      analysis = await W.inspectWilayah(buf, window.JSZip);
      keputusan = analysis.combos.map(defaultKeputusan);
      const cols = [analysis.fieldPr, analysis.fieldKk].filter(Boolean).join(" · ");
      selectedFileSize.textContent = `${formatBytes(file.size)} • Layer: ${analysis.info.layerName} • ${fmt(
        analysis.info.numRecords
      )} bidang • ${cols}`;
      filter = analysis.combos.some(isTodo) ? "todo" : "all";
      renderSummary();
      renderTable();
      renderApplyHint();
      sectionCheck.classList.remove("hidden");
      sectionOutput.classList.remove("hidden");
    } catch (err) {
      analysis = null;
      selectedFileSize.textContent = formatBytes(file.size);
      inspectError.innerHTML = `<div class="callout-title">Gagal membaca file SHP</div><div>${esc(
        err && err.message ? err.message : String(err)
      )}</div>`;
      inspectError.classList.remove("hidden");
    }
  }

  async function apply() {
    if (!analysis) return;
    applyError.classList.add("hidden");
    applyResult.classList.add("hidden");
    const plan = W.planRowValues(analysis, keputusan);
    if (!plan.rowsChanged) {
      applyResult.innerHTML =
        '<div class="callout-title">Tidak ada yang perlu diubah</div><div>Nilai WADMPR/WADMKK sudah sesuai (atau dibiarkan). SHP asli bisa langsung dipakai.</div>';
      applyResult.classList.remove("hidden");
      return;
    }
    btnApply.disabled = true;
    btnApply.textContent = "Memproses...";
    try {
      const out = await W.buildFixedZip(analysis, keputusan, { outputType: "blob" }, window.JSZip);
      download(out.data, out.fileName);
      applyResult.innerHTML = `<div class="callout-title">Selesai — ${fmt(out.rowsChanged)} bidang dikoreksi</div>
        <div><code>${esc(out.fileName)}</code> (${formatBytes(out.size)}) berisi semua file layer asli; hanya kolom <code>${esc(
          [analysis.fieldPr, analysis.fieldKk].filter(Boolean).join("</code> dan <code>")
        )}</code> di <code>.dbf</code> yang diubah. Lanjutkan ke <a href="konversi-bidang.html">Konversi Bidang</a> bila perlu.</div>`;
      applyResult.classList.remove("hidden");
    } catch (err) {
      applyError.innerHTML = `<div class="callout-title">Gagal membuat ZIP</div><div>${esc(
        err && err.message ? err.message : String(err)
      )}</div>`;
      applyError.classList.remove("hidden");
    } finally {
      btnApply.disabled = false;
      btnApply.textContent = "Terapkan & Unduh ZIP";
    }
  }

  function exportCsv() {
    if (!analysis) return;
    const csv = W.buildReportCsv(analysis, keputusan);
    download(new Blob([csv], { type: "text/csv;charset=utf-8" }), `${analysis.info.layerName}_laporan_wilayah.csv`);
  }

  // ── Event ──────────────────────────────────────────────────

  $("btnPickFile").addEventListener("click", (e) => {
    e.stopPropagation();
    fileInput.click();
  });
  dropzone.addEventListener("click", () => fileInput.click());
  dropzone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fileInput.click();
    }
  });
  dropzone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropzone.classList.add("is-dragover");
  });
  dropzone.addEventListener("dragleave", () => dropzone.classList.remove("is-dragover"));
  dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("is-dragover");
    const file = e.dataTransfer && e.dataTransfer.files ? e.dataTransfer.files[0] : null;
    if (file) handleFile(file);
  });
  fileInput.addEventListener("change", () => {
    const file = fileInput.files ? fileInput.files[0] : null;
    if (file) handleFile(file);
  });
  $("btnReset").addEventListener("click", resetAll);

  document.querySelectorAll(".seg-btn[data-filter]").forEach((b) =>
    b.addEventListener("click", () => {
      filter = b.dataset.filter;
      renderTable();
    })
  );

  comboBody.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-edit]");
    if (!btn) return;
    openPicker(Number(btn.dataset.edit), btn.parentElement);
  });

  btnApply.addEventListener("click", apply);
  btnCsv.addEventListener("click", exportCsv);
})();
