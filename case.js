(function () {
  "use strict";

  function copyWithFeedback(btn, text) {
    if (!text) return;
    const orig = btn.textContent;
    const done = function () {
      btn.textContent = "Copied!";
      window.setTimeout(function () {
        btn.textContent = orig;
      }, 1800);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () {
        fallbackCopy(text);
        done();
      });
    } else {
      fallbackCopy(text);
      done();
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
    } catch (_) {
      // ignore
    }
    document.body.removeChild(ta);
  }

  function initTabs() {
    const tabs = Array.from(document.querySelectorAll(".case-tab[data-tab]"));
    if (!tabs.length) return;

    function activate(tabName, updateHash) {
      tabs.forEach(function (t) {
        const active = t.dataset.tab === tabName;
        t.setAttribute("aria-selected", active ? "true" : "false");
        const panel = document.getElementById(t.getAttribute("aria-controls"));
        if (panel) panel.hidden = !active;
      });

      if (tabName === "pdf") {
        const iframe = document.getElementById("pdf-iframe");
        if (iframe && !iframe.getAttribute("src") && iframe.dataset.src) {
          iframe.setAttribute("src", iframe.dataset.src);
        }
      }

      if (updateHash) {
        const nextHash = tabName === "brief" ? "" : "#" + tabName;
        if (window.location.hash !== nextHash) {
          try {
            window.history.replaceState(null, "", nextHash || window.location.pathname + window.location.search);
          } catch (_) {
            // ignore
          }
        }
      }
    }

    tabs.forEach(function (t) {
      t.addEventListener("click", function () {
        activate(t.dataset.tab, true);
      });
    });

    const initialHash = (window.location.hash || "").replace(/^#/, "");
    if (tabs.some(function (t) { return t.dataset.tab === initialHash; })) {
      activate(initialHash, false);
    }
  }

  function initLayerFilter() {
    const pills = Array.from(document.querySelectorAll(".layer-pill[data-layer]"));
    const sections = Array.from(document.querySelectorAll(".brief-section[data-layer]"));
    if (!pills.length || !sections.length) return;

    function selectLayer(layerVal) {
      pills.forEach(function (p) {
        const active = p.dataset.layer === layerVal;
        p.classList.toggle("is-active", active);
        p.setAttribute("aria-pressed", active ? "true" : "false");
      });
      sections.forEach(function (sec) {
        if (layerVal === "all") {
          sec.hidden = false;
        } else {
          sec.hidden = sec.dataset.layer !== layerVal;
        }
      });
    }

    pills.forEach(function (p) {
      p.addEventListener("click", function () {
        selectLayer(p.dataset.layer);
      });
    });
  }

  function initMetricsFilter() {
    const input = document.getElementById("metrics-filter");
    const table = document.getElementById("metrics-table");
    const countEl = document.getElementById("metrics-count");
    if (!input || !table) return;

    const rows = Array.from(table.querySelectorAll("tbody tr"));
    const total = rows.length;

    input.addEventListener("input", function () {
      const q = (input.value || "").trim().toLowerCase();
      let shown = 0;
      rows.forEach(function (tr) {
        const match = !q || (tr.dataset.metricHaystack || "").includes(q);
        tr.hidden = !match;
        if (match) shown += 1;
      });
      if (countEl) {
        countEl.textContent = q
          ? "Showing " + shown + " of " + total + " metrics"
          : total + " verified metrics";
      }
    });

    const copyBtn = document.getElementById("copy-metrics-btn");
    const jsonEl = document.getElementById("metrics-json-data");
    if (copyBtn && jsonEl) {
      copyBtn.addEventListener("click", function () {
        copyWithFeedback(copyBtn, jsonEl.textContent.trim());
      });
    }
  }

  function initCopyButtons() {
    document.querySelectorAll("[data-copy-text]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        copyWithFeedback(btn, btn.getAttribute("data-copy-text") || "");
      });
    });
  }

  function initLightbox() {
    const lightbox = document.getElementById("figure-lightbox");
    const img = document.getElementById("lightbox-img");
    const titleEl = document.getElementById("lightbox-title");
    const capEl = document.getElementById("lightbox-caption");
    if (!lightbox || !img) return;

    function close() {
      lightbox.hidden = true;
      document.body.style.overflow = "";
    }

    document.querySelectorAll(".figure-zoom-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        img.src = btn.dataset.zoomSrc || "";
        img.alt = btn.dataset.zoomTitle || "Enlarged audit figure";
        if (titleEl) titleEl.textContent = btn.dataset.zoomTitle || "";
        if (capEl) capEl.textContent = btn.dataset.zoomCaption || "";
        lightbox.hidden = false;
        document.body.style.overflow = "hidden";
      });
    });

    lightbox.querySelectorAll("[data-lightbox-close]").forEach(function (el) {
      el.addEventListener("click", close);
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !lightbox.hidden) close();
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initTabs();
    initLayerFilter();
    initMetricsFilter();
    initCopyButtons();
    initLightbox();
  });
})();
