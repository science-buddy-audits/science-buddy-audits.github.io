(function () {
  "use strict";

  const VERDICT_LABELS = {
    holds: "Holds",
    fragile: "Fragile",
    invalidated: "Invalidated",
    abstained: "Abstained",
  };

  const VALID_VERDICTS = new Set(Object.keys(VERDICT_LABELS));

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function link(href, text, external, ariaLabel) {
    const a = document.createElement("a");
    a.href = href;
    a.textContent = text;
    if (external) {
      a.target = "_blank";
      a.rel = "noopener";
    }
    if (ariaLabel) {
      a.setAttribute("aria-label", ariaLabel);
    }
    return a;
  }

  function normalizeQuery(raw) {
    let q = (raw || "").trim().toLowerCase();
    q = q.replace(/^https?:\/\/(?:dx\.)?doi\.org\//, "");
    q = q.replace(/^doi:\s*/, "");
    return q;
  }

  function renderScorecard(summary) {
    const total = summary.total_studies || 0;
    const completed = summary.completed_dossiers || 0;
    const abstained = summary.verdict_counts.abstained || 0;

    document.getElementById("stat-total").textContent = total;
    document.getElementById("stat-holds").textContent = summary.verdict_counts.holds || 0;
    document.getElementById("stat-fragile").textContent = summary.verdict_counts.fragile || 0;
    document.getElementById("stat-invalidated").textContent = summary.verdict_counts.invalidated || 0;
    document.getElementById("stat-abstained").textContent = abstained;

    const totalSub = document.getElementById("stat-total-sub");
    if (totalSub && summary.completed_dossiers !== undefined) {
      totalSub.textContent = completed + " dossiers \u00b7 " + abstained + " abstained";
    }

    const caption = document.getElementById("scorecard-caption");
    if (caption) {
      caption.textContent =
        "All listed studies across " +
        summary.cluster_count +
        " published clusters (" +
        completed +
        " completed dossiers, " +
        abstained +
        " documented abstentions)";
    }

    const introSummary = document.getElementById("intro-study-summary");
    if (introSummary) {
      introSummary.textContent =
        "Across " +
        total +
        " listed studies (" +
        completed +
        " completed dossiers and " +
        abstained +
        " documented abstentions), each completed dossier";
    }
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
      const parts = [c.study_count + " listed"];
      if (counts.holds) parts.push(counts.holds + " holds");
      if (counts.fragile) parts.push(counts.fragile + " fragile");
      if (counts.invalidated) parts.push(counts.invalidated + " invalidated");
      if (counts.abstained) parts.push(counts.abstained + " abstained");
      if (c.source_commit) parts.push("commit " + c.source_commit.slice(0, 7));

      const meta = el("div", "cluster-meta", parts.join(" \u00b7 "));

      const docsRow = el("div", "cluster-docs");
      if (c.doc_links && c.doc_links.length) {
        c.doc_links.forEach(function (d) {
          docsRow.appendChild(
            link(d.url, d.label, true, c.short_label + " " + d.label)
          );
        });
      }

      const footer = el("div", "cluster-footer");
      const filterBtn = link(
        "#registry",
        "Filter table",
        false,
        "Filter registry table to " + c.short_label
      );
      filterBtn.addEventListener("click", function () {
        onSelectCluster(c.cluster_id);
      });

      footer.appendChild(filterBtn);
      footer.appendChild(
        link(c.repo_url, "GitHub repo \u2197", true, "Open " + c.short_label + " GitHub repository")
      );

      card.appendChild(top);
      card.appendChild(meta);
      if (docsRow.childNodes.length) card.appendChild(docsRow);
      card.appendChild(footer);
      container.appendChild(card);
    });
  }

  function renderFindingCell(td, s) {
    const text = (s.key_finding || "").trim();
    if (!text) {
      td.textContent = "\u2014";
      return;
    }

    if (text.length <= 150) {
      td.appendChild(el("span", "", text));
    } else {
      const cut = text.lastIndexOf(" ", 140);
      const preview = text.slice(0, cut > 80 ? cut : 140).trim() + "\u2026";
      td.appendChild(el("span", "", preview));
      const details = document.createElement("details");
      details.className = "finding-details";
      const summary = el("summary", "", "Full finding");
      details.appendChild(summary);
      details.appendChild(el("p", "", text));
      td.appendChild(details);
    }

    if (s.reopening_criteria) {
      td.appendChild(el("span", "reopen-note", "Reopen when: " + s.reopening_criteria));
    }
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
      if (!VALID_VERDICTS.has(s.verdict_category)) {
        throw new Error("Invalid verdict_category for " + s.cluster_id + "/" + s.case_id);
      }

      const tr = el("tr");
      const studyLabel = s.citation + " (" + s.cluster_short_label + " " + s.case_id + ")";

      // Study column (row header for screen readers)
      const thStudy = el("th", "col-study");
      thStudy.scope = "row";
      const citeDiv = el("div", "study-citation");
      if (s.case_page_path) {
        citeDiv.appendChild(link(s.case_page_path, s.citation, false, "Open audit case page for " + studyLabel));
      } else {
        citeDiv.textContent = s.citation;
      }
      thStudy.appendChild(citeDiv);
      if (s.title) {
        thStudy.appendChild(el("div", "study-title", s.title));
      }
      const metaRow = el("div", "study-meta-row");
      if (s.doi) {
        metaRow.appendChild(
          link("https://doi.org/" + s.doi, "doi:" + s.doi, true, "Original paper DOI for " + s.citation)
        );
      }
      if (s.publication_status && s.publication_status.label) {
        const ps = s.publication_status;
        if (ps.doi) {
          const psLink = link(
            "https://doi.org/" + ps.doi,
            ps.label + " \u2197",
            true,
            ps.label + " notice for " + s.citation
          );
          psLink.className = "pub-status-link";
          metaRow.appendChild(psLink);
        } else {
          metaRow.appendChild(el("span", "pub-status-link", ps.label));
        }
      }
      if (metaRow.childNodes.length) thStudy.appendChild(metaRow);
      tr.appendChild(thStudy);

      // Cluster column
      const tdCluster = el("td", "col-cluster");
      tdCluster.setAttribute("data-label", "Cluster");
      tdCluster.appendChild(
        link(s.cluster_repo_url, s.cluster_short_label, true, "Open " + s.cluster_short_label + " repository")
      );
      tdCluster.appendChild(el("div", "muted", s.case_id));
      tr.appendChild(tdCluster);

      // Verdict column
      const tdVerdict = el("td", "col-verdict");
      tdVerdict.setAttribute("data-label", "Verdict");
      const vKey = s.verdict_category;
      tdVerdict.appendChild(el("span", "badge badge-" + vKey, VERDICT_LABELS[vKey]));
      if (s.verdict_qualifier) {
        tdVerdict.appendChild(el("span", "verdict-note", s.verdict_qualifier));
      }
      tr.appendChild(tdVerdict);

      // Finding column
      const tdFinding = el("td", "col-finding");
      tdFinding.setAttribute("data-label", "Finding");
      renderFindingCell(tdFinding, s);
      tr.appendChild(tdFinding);

      // Links column
      const tdLinks = el("td", "col-links");
      tdLinks.setAttribute("data-label", "Dossier");
      const stack = el("div", "links-stack");
      if (s.case_page_path) {
        stack.appendChild(link(s.case_page_path, "View Case", false, "View case page for " + studyLabel));
      }
      if (s.verdict_category !== "abstained" && s.case_page_path && (s.pdf_pages_url || s.pdf_url)) {
        stack.appendChild(link(s.case_page_path + "#pdf", "PDF Brief", false, "View PDF brief for " + studyLabel));
      } else if (s.pdf_url) {
        stack.appendChild(link(s.pdf_url, "PDF Brief \u2197", true, "Open PDF brief for " + studyLabel));
      }
      if (s.dossier_url) {
        stack.appendChild(link(s.dossier_url, "GitHub \u2197", true, "Open GitHub dossier for " + studyLabel));
      } else if (!s.dossier_url && !s.pdf_url) {
        const logUrl = s.abstention_url || s.cluster_repo_url;
        stack.appendChild(link(logUrl, "Abstention log \u2197", true, "Open abstention log for " + studyLabel));
      }
      tdLinks.appendChild(stack);
      tr.appendChild(tdLinks);

      tbody.appendChild(tr);
    });
  }

  function setControlsDisabled(disabled) {
    ["filter-search", "filter-cluster", "filter-verdict", "filter-sort", "filter-clear"].forEach(function (id) {
      const node = document.getElementById(id);
      if (node) node.disabled = disabled;
    });
  }

  async function init() {
    const clustersList = document.getElementById("clusters-list");
    const countEl = document.getElementById("registry-count");
    const tbody = document.getElementById("registry-body");

    clustersList.innerHTML = "<p class=\"muted\">Loading clusters&hellip;</p>";
    countEl.textContent = "Loading studies\u2026";
    tbody.innerHTML = "<tr><td colspan=\"5\" class=\"muted\">Loading registry&hellip;</td></tr>";

    try {
      const resp = await fetch("data/registry.json", { cache: "no-cache" });
      if (!resp.ok) throw new Error("HTTP " + resp.status);
      const data = await resp.json();

      if (!data || !Array.isArray(data.studies) || !Array.isArray(data.clusters)) {
        throw new Error("Malformed registry.json");
      }

      renderScorecard(data.summary);

      const footerUpdated = document.getElementById("footer-updated");
      if (footerUpdated && data.generated_at_utc) {
        footerUpdated.textContent = "Updated " + data.generated_at_utc.slice(0, 10);
      }

      const clusterSelect = document.getElementById("filter-cluster");
      const verdictSelect = document.getElementById("filter-verdict");
      const sortSelect = document.getElementById("filter-sort");
      const searchInput = document.getElementById("filter-search");
      const clearBtn = document.getElementById("filter-clear");

      data.clusters.forEach(function (c) {
        const opt = document.createElement("option");
        opt.value = c.cluster_id;
        opt.textContent = c.short_label + " (" + c.study_count + ")";
        clusterSelect.appendChild(opt);
      });

      const params = new URLSearchParams(window.location.search);
      const initialCluster = params.get("cluster");
      if (initialCluster && data.clusters.some(function (c) { return c.cluster_id === initialCluster; })) {
        clusterSelect.value = initialCluster;
      }

      function applyFilters() {
        const clusterVal = clusterSelect.value;
        const verdictVal = verdictSelect.value;
        const sortVal = sortSelect.value;
        const q = normalizeQuery(searchInput.value);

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
              s.reopening_criteria,
              s.publication_status && s.publication_status.label,
            ]
              .filter(Boolean)
              .join(" ")
              .toLowerCase();
            if (!hay.includes(q)) return false;
          }
          return true;
        });

        const sorted = filtered.slice();
        if (sortVal === "author") {
          sorted.sort(function (a, b) {
            return (a.citation || "").localeCompare(b.citation || "");
          });
        } else if (sortVal === "year_desc") {
          sorted.sort(function (a, b) {
            return (b.pub_year || 0) - (a.pub_year || 0);
          });
        } else if (sortVal === "year_asc") {
          sorted.sort(function (a, b) {
            return (a.pub_year || 9999) - (b.pub_year || 9999);
          });
        }

        const hasActiveFilter =
          clusterVal !== "all" || verdictVal !== "all" || sortVal !== "published" || Boolean(q);
        clearBtn.disabled = !hasActiveFilter;

        countEl.textContent =
          "Showing " + sorted.length + " of " + data.studies.length + " studies";
        renderRows(sorted);
      }

      renderClusters(data.clusters, function (clusterId) {
        clusterSelect.value = clusterId;
        verdictSelect.value = "all";
        searchInput.value = "";
        applyFilters();
      });

      clearBtn.addEventListener("click", function () {
        clusterSelect.value = "all";
        verdictSelect.value = "all";
        sortSelect.value = "published";
        searchInput.value = "";
        applyFilters();
      });

      clusterSelect.addEventListener("change", applyFilters);
      verdictSelect.addEventListener("change", applyFilters);
      sortSelect.addEventListener("change", applyFilters);
      searchInput.addEventListener("input", applyFilters);

      applyFilters();

      if (window.location.hash === "#registry") {
        const regSection = document.getElementById("registry");
        if (regSection) {
          regSection.scrollIntoView();
        }
      }
    } catch (err) {
      setControlsDisabled(true);
      clustersList.innerHTML = "";
      const cNote = el("p", "muted");
      cNote.appendChild(document.createTextNode("Unable to load cluster metadata. View repositories directly on "));
      cNote.appendChild(link("https://github.com/science-buddy-audits", "GitHub", true));
      cNote.appendChild(document.createTextNode("."));
      clustersList.appendChild(cNote);

      countEl.textContent = "Registry data unavailable";

      tbody.innerHTML = "";
      const tr = el("tr");
      const td = el("td", "muted");
      td.colSpan = 5;
      td.appendChild(document.createTextNode("Could not load "));
      td.appendChild(link("data/registry.json", "data/registry.json", false));
      td.appendChild(document.createTextNode(" (if previewing locally, serve this folder with "));
      td.appendChild(el("code", "", "python3 -m http.server"));
      td.appendChild(document.createTextNode(") or browse directly on "));
      td.appendChild(link("https://github.com/science-buddy-audits", "GitHub", true));
      td.appendChild(document.createTextNode("."));
      tr.appendChild(td);
      tbody.appendChild(tr);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
