#!/usr/bin/env python3
"""Standalone stdlib verifier for the Science Buddy Audits public hub.

Runs offline by default using only the Python 3.11 standard library:
  1. Validates `data/registry.json` schema, unique (cluster_id, case_id) pairs,
     verdict enums, summary totals, per-cluster counts, abstention metadata,
     completed dossier URLs, and 40-hex `source_commit` hashes.
  2. Verifies `README.md` cluster table counts match `data/registry.json`.
  3. Scans tracked text files using generic host-path and credential patterns.
  4. Optional `--online`: verifies HTTP 200 and HTML `#fragment` anchors across
     hub HTML and Markdown links.

Usage:
    python3 verify_hub.py
    python3 verify_hub.py --online
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

REQUIRED_FILES = (
    "index.html",
    "methodology.html",
    "corrections.html",
    "styles.css",
    "app.js",
    "case.js",
    "README.md",
    "LICENSE",
    ".nojekyll",
    "verify_hub.py",
    "data/registry.json",
)

VALID_VERDICTS = {"holds", "fragile", "invalidated", "abstained"}
HEX40_RE = re.compile(r"^[0-9a-f]{40}$")
TEXT_EXTENSIONS = {".html", ".css", ".js", ".json", ".md", ".txt", ".py", ".yml", ".yaml", ""}

# Generic host-path and credential hygiene patterns only.
GENERIC_HYGIENE_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("host_path_users", re.compile(r"(?<![A-Za-z0-9_])/Users/[A-Za-z0-9._-]+")),
    ("host_path_home", re.compile(r"(?<![A-Za-z0-9_])/home/[A-Za-z0-9._-]+")),
    ("host_path_private_tmp", re.compile(r"/private/tmp/")),
    ("host_path_var_folders", re.compile(r"/var/folders/")),
    ("file_uri", re.compile(r"file:///")),
    ("gcp_credentials_env", re.compile(r"\bGOOGLE_APPLICATION_CREDENTIALS\b")),
    ("gcs_uri", re.compile(r"gs://[A-Za-z0-9_.-]+")),
)


def _check_registry(root: Path) -> tuple[list[str], dict | None]:
    errors: list[str] = []
    reg_path = root / "data" / "registry.json"
    if not reg_path.is_file():
        return ["Missing data/registry.json"], None

    try:
        data = json.loads(reg_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        return [f"Invalid JSON in data/registry.json: {exc}"], None

    clusters = data.get("clusters")
    studies = data.get("studies")
    summary = data.get("summary")
    if not isinstance(clusters, list) or not isinstance(studies, list) or not isinstance(summary, dict):
        return ["data/registry.json must contain 'clusters' (list), 'studies' (list), and 'summary' (dict)"], None

    cluster_by_id: dict[str, dict] = {}
    for c in clusters:
        cid = c.get("cluster_id")
        if not cid or cid in cluster_by_id:
            errors.append(f"Missing or duplicate cluster_id: {cid!r}")
            continue
        cluster_by_id[cid] = c
        commit = str(c.get("source_commit") or "")
        if not HEX40_RE.match(commit):
            errors.append(f"Cluster {cid} missing valid 40-hex source_commit: {commit!r}")

    seen_pairs: set[tuple[str, str]] = set()
    global_counts = {k: 0 for k in VALID_VERDICTS}
    cluster_counts: dict[str, dict[str, int]] = {
        cid: {k: 0 for k in VALID_VERDICTS} for cid in cluster_by_id
    }
    completed_count = 0

    for s in studies:
        cid = str(s.get("cluster_id") or "")
        case_id = str(s.get("case_id") or "")
        pair = (cid, case_id)
        if pair in seen_pairs:
            errors.append(f"Duplicate study pair: {pair}")
        seen_pairs.add(pair)

        if cid not in cluster_by_id:
            errors.append(f"Study {pair} references unknown cluster_id {cid!r}")
            continue

        repo_url = str(cluster_by_id[cid].get("repo_url") or "")
        vc = s.get("verdict_category")
        if vc not in VALID_VERDICTS:
            errors.append(f"Study {pair} has invalid verdict_category: {vc!r}")
            continue

        global_counts[vc] += 1
        cluster_counts[cid][vc] += 1

        case_page = str(s.get("case_page_path") or "")
        if not case_page:
            errors.append(f"Study {pair} missing case_page_path")
        elif not (root / case_page).is_file():
            errors.append(f"Study {pair} case_page_path does not exist: {case_page}")

        if vc == "abstained":
            if s.get("dossier_url") or s.get("pdf_url"):
                errors.append(f"Abstained study {pair} must have empty dossier_url and pdf_url")
            if not str(s.get("abstention_url") or "").startswith(repo_url):
                errors.append(f"Abstained study {pair} missing valid abstention_url under {repo_url}")
            if not str(s.get("reopening_criteria") or "").strip():
                errors.append(f"Abstained study {pair} missing reopening_criteria")
            if not str(s.get("journal") or "").strip():
                errors.append(f"Abstained study {pair} missing journal")
            if not isinstance(s.get("pub_year"), int):
                errors.append(f"Abstained study {pair} missing integer pub_year")
        else:
            completed_count += 1
            d_url = str(s.get("dossier_url") or "")
            p_url = str(s.get("pdf_url") or "")
            if not d_url.startswith(repo_url + "/tree/"):
                errors.append(f"Completed dossier {pair} has invalid dossier_url: {d_url!r}")
            if not p_url.startswith(repo_url + "/blob/"):
                errors.append(f"Completed dossier {pair} has invalid pdf_url: {p_url!r}")

    if summary.get("cluster_count") != len(clusters):
        errors.append(f"summary.cluster_count={summary.get('cluster_count')} != {len(clusters)}")
    if summary.get("total_studies") != len(studies):
        errors.append(f"summary.total_studies={summary.get('total_studies')} != {len(studies)}")
    if summary.get("completed_dossiers") != completed_count:
        errors.append(f"summary.completed_dossiers={summary.get('completed_dossiers')} != {completed_count}")
    if summary.get("verdict_counts") != global_counts:
        errors.append(f"summary.verdict_counts={summary.get('verdict_counts')} != {global_counts}")

    for cid, c in cluster_by_id.items():
        expected_counts = cluster_counts[cid]
        expected_total = sum(expected_counts.values())
        if c.get("study_count") != expected_total:
            errors.append(f"Cluster {cid} study_count={c.get('study_count')} != {expected_total}")
        if c.get("verdict_counts") != expected_counts:
            errors.append(f"Cluster {cid} verdict_counts={c.get('verdict_counts')} != {expected_counts}")

    return errors, data


def _check_readme_table(root: Path, data: dict) -> list[str]:
    errors: list[str] = []
    readme = root / "README.md"
    if not readme.is_file():
        return ["Missing README.md"]
    text = readme.read_text(encoding="utf-8")
    for c in data.get("clusters", []):
        cc = c["verdict_counts"]
        expected_row = (
            f"| **{c['short_label']}** | {c['study_count']} | {cc['holds']} | "
            f"{cc['fragile']} | {cc['invalidated']} | {cc['abstained']} | "
            f"[`{c['repo_name']}`]({c['repo_url']}) |"
        )
        if expected_row not in text:
            errors.append(f"README.md missing matching cluster table row for {c['cluster_id']}")
    return errors


def _check_generic_hygiene(root: Path) -> list[str]:
    errors: list[str] = []
    for p in sorted(root.rglob("*")):
        if not p.is_file() or ".git" in p.parts:
            continue
        if p.name == "verify_hub.py":
            continue
        if p.suffix.lower() not in TEXT_EXTENSIONS:
            continue
        rel = p.relative_to(root).as_posix()
        text = p.read_text(encoding="utf-8", errors="replace")
        for rule_name, regex in GENERIC_HYGIENE_PATTERNS:
            m = regex.search(text)
            if m:
                errors.append(f"[{rule_name}] {rel}: matched {m.group(0)!r}")
    return errors


def _extract_links(root: Path, data: dict) -> list[tuple[str, str]]:
    """Collect (source_file, url) pairs from HTML, README.md, and registry.json."""
    links: list[tuple[str, str]] = []
    href_re = re.compile(r'href="(https?://[^"]+)"')
    md_re = re.compile(r"\]\((https?://[^)\s]+)\)")

    for fname in ("index.html", "methodology.html", "corrections.html"):
        p = root / fname
        if p.is_file():
            for url in href_re.findall(p.read_text(encoding="utf-8")):
                links.append((fname, url))

    readme = root / "README.md"
    if readme.is_file():
        for url in md_re.findall(readme.read_text(encoding="utf-8")):
            links.append(("README.md", url))

    for c in data.get("clusters", []):
        if c.get("repo_url"):
            links.append(("data/registry.json", c["repo_url"]))
        for d in c.get("doc_links") or []:
            if d.get("url"):
                links.append(("data/registry.json", d["url"]))
    for s in data.get("studies", []):
        for key in ("dossier_url", "pdf_url", "abstention_url"):
            if s.get(key):
                links.append(("data/registry.json", s[key]))

    # Deduplicate while preserving order
    seen: set[str] = set()
    unique: list[tuple[str, str]] = []
    for src, url in links:
        if url not in seen:
            seen.add(url)
            unique.append((src, url))
    return unique


def _check_online_links(root: Path, data: dict, timeout: float = 15.0) -> list[str]:
    errors: list[str] = []
    links = _extract_links(root, data)
    body_cache: dict[str, str] = {}

    for src, url in links:
        parsed = urllib.parse.urlsplit(url)
        base_url = urllib.parse.urlunsplit((parsed.scheme, parsed.netloc, parsed.path, parsed.query, ""))
        frag = parsed.fragment

        if base_url not in body_cache:
            req = urllib.request.Request(
                base_url,
                headers={"User-Agent": "science-buddy-audits-hub-verifier/1.0"},
            )
            try:
                with urllib.request.urlopen(req, timeout=timeout) as resp:
                    status = getattr(resp, "status", 200)
                    if status != 200:
                        errors.append(f"[http_{status}] {src}: {url}")
                        continue
                    ctype = (resp.headers.get("Content-Type") or "").lower()
                    body_cache[base_url] = (
                        resp.read().decode("utf-8", errors="replace")
                        if ("html" in ctype or "text" in ctype or "json" in ctype)
                        else ""
                    )
            except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError) as exc:
                errors.append(f"[fetch_error] {src}: {url} ({exc})")
                continue

        if frag:
            html = body_cache.get(base_url, "")
            patterns = (
                f'id="{frag}"',
                f"id='{frag}'",
                f'id="user-content-{frag}"',
                f'href="#{frag}"',
            )
            if not any(pat in html for pat in patterns):
                errors.append(f"[missing_fragment] {src}: {url} (fragment #{frag} not found)")

    return errors


def main() -> None:
    parser = argparse.ArgumentParser(description="Verify Science Buddy Audits hub integrity.")
    parser.add_argument(
        "--root",
        type=Path,
        default=Path(__file__).resolve().parent,
        help="Hub repository root directory (defaults to script directory)",
    )
    parser.add_argument(
        "--online",
        action="store_true",
        help="Also verify HTTP 200 and HTML #fragment anchors for external links",
    )
    args = parser.parse_args()
    root = args.root.resolve()

    errors: list[str] = []
    for rel in REQUIRED_FILES:
        if not (root / rel).is_file():
            errors.append(f"Missing required file: {rel}")

    reg_errors, data = _check_registry(root)
    errors.extend(reg_errors)
    if data is not None:
        errors.extend(_check_readme_table(root, data))
    errors.extend(_check_generic_hygiene(root))

    if args.online and data is not None:
        errors.extend(_check_online_links(root, data))

    if errors:
        print(f"FAIL ({len(errors)} error(s)):", file=sys.stderr)
        for err in errors:
            print(f"  - {err}", file=sys.stderr)
        sys.exit(1)

    mode = "offline + online" if args.online else "offline"
    total = data["summary"]["total_studies"] if data else 0
    print(f"PASS ({mode}): verified {total} studies across {len(data['clusters'])} clusters with 0 errors.")


if __name__ == "__main__":
    main()
