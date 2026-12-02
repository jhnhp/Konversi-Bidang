// Panel "Daftar Wilayah Acuan": telusuri & cari provinsi dan kabupaten/kota.
(function () {
  "use strict";

  const W = window.WilayahEngine;
  if (!W) return;

  const $ = (id) => document.getElementById(id);
  const search = $("refSearch");
  const selProv = $("refProv");
  const jenisSeg = $("refJenis");
  const head = $("refHead");
  const body = $("refBody");
  const empty = $("refEmpty");
  const count = $("refCount");
  const saranBox = $("refSaran");

  const state = { tab: "kab", jenis: "", kodeProv: "" };

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /** Tebalkan bagian nama yang cocok dengan teks pencarian (tanpa awalan administratif). */
  function highlight(nama, q) {
    const needle = String(q || "")
      .trim()
      .replace(/^(provinsi|prov\.?|kabupaten|kab\.?|kota\s+administrasi|kota\s+adm\.?|kota)\s+/i, "")
      .trim();
    if (needle.length < 2) return esc(nama);
    const idx = nama.toLowerCase().indexOf(needle.toLowerCase());
    if (idx < 0) return esc(nama);
    return (
      esc(nama.slice(0, idx)) +
      "<mark>" + esc(nama.slice(idx, idx + needle.length)) + "</mark>" +
      esc(nama.slice(idx + needle.length))
    );
  }

  function copyBtn(text) {
    return `<button type="button" class="copy-btn" data-copy="${esc(text)}" title="Salin “${esc(text)}”">Salin</button>`;
  }

  async function copyText(text, btn) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (_) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    const old = btn.textContent;
    btn.textContent = "Tersalin ✓";
    btn.classList.add("is-done");
    setTimeout(() => {
      btn.textContent = old;
      btn.classList.remove("is-done");
    }, 1200);
  }

  // Isi pilihan provinsi + angka tab.
  selProv.innerHTML =
    `<option value="">Semua provinsi (${W.provinsi.length})</option>` +
    W.provinsi.map((p) => `<option value="${esc(p.kode)}">${esc(p.kode)} · ${esc(p.nama)}</option>`).join("");
  $("cntTabKab").textContent = W.kabkota.length;
  $("cntTabProv").textContent = W.provinsi.length;

  function renderSaran(s) {
    if (!s) {
      saranBox.classList.add("hidden");
      return;
    }
    const label = s.jenis === "provinsi" ? "WADMPR" : "WADMKK";
    const tempat = s.provinsi ? ` <span class="saran-prov">· ${esc(s.provinsi)}</span>` : "";
    let cls;
    let title;
    if (s.status === "ok") {
      cls = "callout-ok";
      title = `Sudah sesuai tabel (${label})`;
    } else if (s.status === "fix") {
      cls = "callout-ok";
      title = `Penulisan yang benar (${label})`;
    } else {
      cls = "callout-warn";
      title = `Mungkin maksudnya (${label})`;
    }
    const alasan = s.status === "ok" ? "" : `<div class="saran-why">${esc((s.alasan || []).join(" · "))}</div>`;
    saranBox.className = `callout ${cls} saran-box`;
    saranBox.innerHTML = `<div class="saran-main"><div><div class="callout-title">${title}</div>
        <div class="saran-name"><strong>${esc(s.nama)}</strong>${tempat}</div>${alasan}</div>
        ${copyBtn(s.nama)}</div>`;
    saranBox.classList.remove("hidden");
  }

  function renderKab() {
    const q = search.value;
    const res = W.searchKabKota(q, { kodeProv: state.kodeProv || null, jenis: state.jenis || null });
    renderSaran(res.saran);
    head.innerHTML = "<tr><th>Kode</th><th>Nama di tabel (WADMKK)</th><th>Jenis</th><th>Provinsi (WADMPR)</th><th></th></tr>";
    body.innerHTML = res.items
      .map(({ ref, mirip }) => {
        const jenis = ref.type === "kota" ? '<span class="tag tag-fix">Kota</span>' : '<span class="tag">Kabupaten</span>';
        const sim = mirip ? ` <span class="file-size">≈${Math.round(mirip * 100)}%</span>` : "";
        return `<tr>
          <td class="mono">${esc(ref.kode)}</td>
          <td class="ref-name">${highlight(ref.nama, q)}${sim}</td>
          <td>${jenis}</td>
          <td><button type="button" class="link-btn" data-prov="${esc(ref.kodeProv)}" title="Tampilkan semua kab/kota di provinsi ini">${highlight(ref.provinsi, q)}</button></td>
          <td class="cell-act">${copyBtn(ref.nama)}</td>
        </tr>`;
      })
      .join("");
    empty.classList.toggle("hidden", res.items.length > 0);
    count.textContent = `${res.items.length} dari ${W.kabkota.length} kabupaten/kota`;
  }

  function renderProv() {
    const q = search.value;
    const rows = W.searchProvinsi(q);
    const res = q.trim() ? W.searchKabKota(q, {}) : null;
    renderSaran(res && res.saran && res.saran.jenis === "provinsi" ? res.saran : null);
    head.innerHTML = "<tr><th>Kode</th><th>Nama di tabel (WADMPR)</th><th class="num">Kab.</th><th class="num">Kota</th><th></th></tr>";
    body.innerHTML = rows
      .map(
        ({ ref, kab, kota }) => `<tr>
          <td class="mono">${esc(ref.kode)}</td>
          <td class="ref-name">${highlight(ref.nama, q)}</td>
          <td class="mono num">${kab}</td>
          <td class="mono num">${kota}</td>
          <td class="cell-act">
            <button type="button" class="link-btn" data-prov="${esc(ref.kode)}">Lihat ${kab + kota} kab/kota</button>
            ${copyBtn(ref.nama)}
          </td>
        </tr>`
      )
      .join("");
    empty.classList.toggle("hidden", rows.length > 0);
    count.textContent = `${rows.length} dari ${W.provinsi.length} provinsi`;
  }

  function render() {
    document.querySelectorAll(".ref-tab").forEach((b) => {
      const on = b.dataset.tab === state.tab;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    jenisSeg.querySelectorAll(".seg-btn").forEach((b) => b.classList.toggle("is-active", b.dataset.jenis === state.jenis));
    const kabMode = state.tab === "kab";
    selProv.classList.toggle("hidden", !kabMode);
    jenisSeg.classList.toggle("hidden", !kabMode);
    search.placeholder = kabMode
      ? "Cari… mis. kab musi rawas, jakarta barat, DIY, padangsidimpuan"
      : "Cari provinsi… mis. sumatera, DIY, kalbar, provinsi papua";
    if (kabMode) renderKab();
    else renderProv();
  }

  let timer = null;
  search.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(render, 80);
  });
  search.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      search.value = "";
      render();
    }
  });
  selProv.addEventListener("change", () => {
    state.kodeProv = selProv.value;
    render();
  });
  jenisSeg.addEventListener("click", (e) => {
    const b = e.target.closest("[data-jenis]");
    if (!b) return;
    state.jenis = b.dataset.jenis;
    render();
  });
  document.querySelectorAll(".ref-tab").forEach((b) =>
    b.addEventListener("click", () => {
      state.tab = b.dataset.tab;
      render();
    })
  );

  document.getElementById("daftar-acuan").addEventListener("click", (e) => {
    const c = e.target.closest("[data-copy]");
    if (c) {
      copyText(c.dataset.copy, c);
      return;
    }
    const p = e.target.closest("[data-prov]");
    if (p) {
      state.tab = "kab";
      state.kodeProv = p.dataset.prov;
      selProv.value = state.kodeProv;
      search.value = "";
      render();
      search.focus();
    }
  });

  render();
})();
