# Science Buddy Audits

Independent, offline-reproducible computational audits of published biomedical and machine-learning studies.

- **Website & Searchable Registry:** [https://science-buddy-audits.github.io](https://science-buddy-audits.github.io)
- **Methodology & Verdict Criteria:** [https://science-buddy-audits.github.io/methodology.html](https://science-buddy-audits.github.io/methodology.html)
- **Verify Locally & Right of Reply:** [https://science-buddy-audits.github.io/corrections.html](https://science-buddy-audits.github.io/corrections.html)

## What We Do

Every published dossier evaluates whether a study's headline quantitative claims hold up under basic computational and statistical hygiene using only public manuscripts, public code, and SHA-256-verified public datasets. Each cluster ships with pinned dependencies (`pyproject.toml` + `uv.lock`), a deterministic data fetcher (`download_data.py`), standalone reproduction scripts (`reproduce_audit.py`), and 3-layer briefs (plain-English summary, methodological findings, and technical evidence).

We also publish preregistered **negative-control calibration batches** and explicit **abstentions** so readers can evaluate specificity alongside sensitivity. A finding of *Fragile* or *Invalidated* documents a verifiable computational or methodological issue in the publicly staged artifacts and is **not** an allegation of scientific misconduct.

## Published Audit Clusters

Across **3 clusters** (**32 studies** checked: 7 Holds, 12 Fragile, 10 Invalidated, 3 Abstained):

| Cluster | Studies | Holds | Fragile | Invalidated | Abstained | Repository |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| **Clinical ML Biomarkers** | 10 | 2 | 7 | 1 | 0 | [`clinical-ml-biomarker-audits`](https://github.com/science-buddy-audits/clinical-ml-biomarker-audits) |
| **Negative Controls** | 10 | 5 | 2 | 0 | 3 | [`calibration-negative-controls`](https://github.com/science-buddy-audits/calibration-negative-controls) |
| **Poore et al. (2020)** | 12 | 0 | 3 | 9 | 0 | [`poore-2020-tcga-microbiome-audits`](https://github.com/science-buddy-audits/poore-2020-tcga-microbiome-audits) |

## Reproduce Any Dossier Locally

```bash
git clone https://github.com/science-buddy-audits/<cluster-repo>.git
cd <cluster-repo>
uv sync --frozen
uv run python download_data.py
uv run python <case_dir>/reproduce_audit.py
```

## Corrections & Right of Reply

Authors, editors, and independent researchers can report errors, propose alternative specifications, or submit newly released public datasets via [GitHub Issues](https://github.com/science-buddy-audits/science-buddy-audits.github.io/issues) or email at `matt.toronto97@gmail.com`.
