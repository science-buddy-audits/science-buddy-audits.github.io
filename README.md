# Science Buddy Audits

Independent, independently executable computational audits of published biomedical and machine-learning studies.

- **Website & Searchable Registry:** [https://science-buddy-audits.github.io](https://science-buddy-audits.github.io)
- **Methodology & Verdict Criteria:** [https://science-buddy-audits.github.io/methodology.html](https://science-buddy-audits.github.io/methodology.html)
- **Verify, Cite & Right of Reply:** [https://science-buddy-audits.github.io/corrections.html](https://science-buddy-audits.github.io/corrections.html)

## What We Do

Across **54 listed studies** (**50 completed dossiers** and **4 documented abstentions**), each completed dossier evaluates whether selected headline quantitative claims hold up under basic computational and statistical hygiene using public manuscripts, public code, and SHA-256-verified public datasets. Each cluster ships with pinned dependencies (`pyproject.toml` + `uv.lock`), a deterministic data fetcher (`download_data.py`), standalone reproduction scripts (`reproduce_audit.py`), and 4-layer briefs.

We also publish an expected-robust calibration cluster (of 10 studies: 5 held, 2 were fragile, 0 were invalidated, and 3 abstained; this documents calibration outcomes and does not estimate sensitivity, specificity, or a population false-positive rate). A finding of *Fragile* or *Invalidated* documents a verifiable computational or methodological issue in the publicly staged artifacts and is **not** an allegation of scientific misconduct.

## Published Audit Clusters

Across **4 clusters** (**54 studies listed**: 10 Holds, 27 Fragile, 13 Invalidated [includes 1 mixed-evidence case], 4 Abstained):

| Cluster | Listed | Holds | Fragile | Invalidated | Abstained | Repository |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| **Clinical ML Biomarkers** | 10 | 2 | 7 | 1 | 0 | [`clinical-ml-biomarker-audits`](https://github.com/science-buddy-audits/clinical-ml-biomarker-audits) |
| **Community Requests** | 5 | 0 | 3 | 2 | 0 | [`community-requested-audits`](https://github.com/science-buddy-audits/community-requested-audits) |
| **Negative Controls** | 27 | 8 | 13 | 2 | 4 | [`calibration-negative-controls`](https://github.com/science-buddy-audits/calibration-negative-controls) |
| **Poore et al. (2020)** | 12 | 0 | 4 | 8 | 0 | [`poore-2020-tcga-microbiome-audits`](https://github.com/science-buddy-audits/poore-2020-tcga-microbiome-audits) |

## Runnable Verification Example

Prerequisites: `git`, [`uv`](https://docs.astral.sh/uv/), and Python 3.11 (environment setup and dataset downloads require internet access; once downloaded, checks run offline):

```bash
git clone https://github.com/science-buddy-audits/clinical-ml-biomarker-audits.git
cd clinical-ml-biomarker-audits
uv sync --frozen
uv run --frozen python verify_publication.py
uv run --frozen python verify_publication.py --case case_04 --with-data
```

See [https://science-buddy-audits.github.io/corrections.html](https://science-buddy-audits.github.io/corrections.html) for other cluster quickstarts, numerical tolerances, citation format, and checksum-mismatch guidance.

## Corrections, Licensing & Contact

Authors, editors, and independent researchers can report errors, propose alternative specifications, or submit newly released public datasets via [GitHub Issues](https://github.com/science-buddy-audits/science-buddy-audits.github.io/issues) or email at `matt.toronto97@gmail.com` (do not upload patient-level or controlled-access data). Hub code is MIT-licensed and hub prose/`registry.json` are CC BY 4.0 (see [`LICENSE`](./LICENSE)); third-party manuscripts and datasets remain under their original licenses.
