(function () {
  "use strict";

  const VERDICT_LABELS = {
    holds: "Holds",
    fragile: "Fragile",
    invalidated: "Invalidated",
    abstained: "Abstained",
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function link(href, text, external) {
    const a = document.createElement("a");
    a.href = href;
    a.textContent = text;
    if (external) {
      a.target = "_blank";
      a.rel = "noopener";
    }
    return a;
  }

  function renderScorecard(summary) {
    document.getElementById("stat-total").textContent = summary.total_studies;
    document.getElementById("stat-holds").textContent = summary.verdict_counts.holds || 0;
    document.getElementById("stat-fragile").textContent = summary.verdict_counts.fragile || 0;
    document.getElementById("stat-invalidated").textContent = summary.verdict_counts.invalidated || 0;
    document.getElementById("stat-abstained").textContent = summary.verdict_counts.abstained || 0;
  }

  function renderClusters(clusters, onSelectCluster) {
    const container = document.getElementById("clusters-list");
    container.innerHTML = "";

    clusters.forEach(function (c) {
      const card = el("article", "cluster-card");
      const top = el("div");
      top.appendChild(el("h3", "", c.title));
      top.appendChild(el("p", "", c.subtitle));

      const counts = c.verdict_counts || {};
      const parts = [c.study_count + " studies"];
      if (counts.holds) parts.push(counts.holds + " holds");
      if (counts.fragile) parts.push(counts.fragile + " fragile");
      if (counts.invalidated) parts.push(counts.invalidated + " invalidated");
      if (counts.abstained) parts.push(counts.abstained + " abstained");

      const meta = el("div", "cluster-meta", parts.join(" \u00b7 "));
      const footer = el("div", "cluster-footer");

      const filterBtn = link("#registry", "Filter table", false);
      filterBtn.addEventListener("click", function () {
        onSelectCluster(c.cluster_id);
      });

      footer.appendChild(filterBtn);
      footer.appendChild(link(c.repo_url, "GitHub repo \u2197", true));

      card.appendChild(top);
      card.appendChild(meta);
      card.appendChild(footer);
      container.appendChild(card);
    });
  }

  function renderRows(studies) {
    const tbody = document.getElementById("registry-body");
    tbody.innerHTML = "";

    if (!studies.length) {
      const tr = el("tr");
      const td = el("td", "muted", "No studies match the current filters.");
      td.colSpan = 5;
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    studies.forEach(function (s) {
      const tr = el("tr");

      // Study column
      const tdStudy = el("td", "col-study");
      tdStudy.appendChild(el("div", "study-citation", s.citation));
      if (s.title) {
        tdStudy.appendChild(el("div", "study-title", s.title));
      }
      if (s.doi) {
        const doiWrap = el("div", "study-doi");
        doiWrap.appendChild(link("https://doi.org/" + s.doi, "doi:" + s.doi, true));
        tdStudy.appendChild(doiWrap);
      }
      tr.appendChild(tdStudy);

      // Cluster column
      const tdCluster = el("td", "col-cluster");
      tdCluster.appendChild(link(s.cluster_repo_url, s.cluster_short_label, true));
      tdCluster.appendChild(el("div", "muted", s.case_id));
      tr.appendChild(tdCluster);

      // Verdict column
      const tdVerdict = el("td", "col-verdict");
      const vKey = s.verdict_category || "abstained";
      tdVerdict.appendChild(
        el("span", "badge badge-" + vKey, VERDICT_LABELS[vKey] || vKey)
      );
      if (s.verdict_qualifier) {
        tdVerdict.appendChild(el("span", "verdict-note", s.verdict_qualifier));
      }
      tr.appendChild(tdVerdict);

      // Finding column
      const tdFinding = el("td", "col-finding", s.key_finding || "\u2014");
      tr.appendChild(tdFinding);

      // Links column
      const tdLinks = el("td", "col-links");
      const stack = el("div", "links-stack");
      if (s.dossier_url) {
        stack.appendChild(link(s.dossier_url, "Dossier \u2197", true));
      }
      if (s.pdf_url) {
        stack.appendChild(link(s.pdf_url, "PDF Brief \u2197", true));
      }
      if (!s.dossier_url && !s.pdf_url) {
        stack.appendChild(link(s.cluster_repo_url, "Cluster log \u2197", true));
      }
      tdLinks.appendChild(stack);
      tr.appendChild(tdLinks);

      tbody.appendChild(tr);
    });
  }

  async function init() {
    try {
      const resp = await fetch("data/registry.json", { cache: "no-cache" });
      if (!resp.ok) throw new Error("HTTP " + resp.status);
      const data = await resp.json();

      renderScorecard(data.summary);

      const footerUpdated = document.getElementById("footer-updated");
      if (footerUpdated && data.generated_at_utc) {
        footerUpdated.textContent = "Updated " + data.generated_at_utc.slice(0, 10);
      }

      const clusterSelect = document.getElementById("filter-cluster");
      const verdictSelect = document.getElementById("filter-verdict");
      const searchInput = document.getElementById("filter-search");
      const countEl = document.getElementById("registry-count");

      data.clusters.forEach(function (c) {
        const opt = document.createElement("option");
        opt.value = c.cluster_id;
        opt.textContent = c.short_label + " (" + c.study_count + ")";
        clusterSelect.appendChild(opt);
      });

      function applyFilters() {
        const clusterVal = clusterSelect.value;
        const verdictVal = verdictSelect.value;
        const q = searchInput.value.trim().toLowerCase();

        const filtered = data.studies.filter(function (s) {
          if (clusterVal !== "all" && s.cluster_id !== clusterVal) return false;
          if (verdictVal !== "all" && s.verdict_category !== verdictVal) return false;
          if (q) {
            const hay = [
              s.citation,
              s.title,
              s.doi,
              s.journal,
              s.case_id,
              s.cluster_short_label,
              s.key_finding,
              s.verdict_qualifier,
            ]
              .filter(Boolean)
              .join(" ")
              .toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });

        countEl.textContent =
          "Showing " + filtered.length + " of " + data.studies.length + " studies";
        renderRows(filtered);
      }

      renderClusters(data.clusters, function (clusterId) {
        clusterSelect.value = clusterId;
        applyFilters();
      });

      clusterSelect.addEventListener("change", applyFilters);
      verdictSelect.addEventListener("change", applyFilters);
      searchInput.addEventListener("input", applyFilters);

      applyFilters();
    } catch (err) {
      const tbody = document.getElementById("registry-body");
      tbody.innerHTML = "";
      const tr = el("tr");
      const td = el(
        "td",
        "muted",
        "Could not load data/registry.json. If previewing locally, serve this folder with: python3 -m http.server"
      );
      td.colSpan = 5;
      tr.appendChild(td);
      tbody.appendChild(tr);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
