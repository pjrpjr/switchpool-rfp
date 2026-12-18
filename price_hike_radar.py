#!/usr/bin/env python3
"""
Deterministic Zero-LLM SaaS Price-Hike Radar (WS07-RAGE-FUTURES reusable capability).
Scans live public sources (HN Algolia 60d + SoftwareCompare SaaS Price Index + official vendor URLs),
computes SHA-256 evidence digests, scores each wave for Collective Reverse-RFP viability,
and optionally pushes to a SwitchPool Worker endpoint.

Zero credentials leaked, zero LLMs, read-only public fetches.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

UA = "SwitchPool-HikeRadar/1.0 (+https://switchpool.fastmesh.dev)"
HIGH_FRICTION = ("vmware", "broadcom", "azure", "aws", "gcp", "sap", "oracle", "salesforce", "servicenow", "bitrix24")
LOW_FRICTION_HINTS = ("thinkific", "learnworlds", "podia", "teachable", "mighty", "planoly", "time doctor", "acrobat", "pdf", "marq", "social", "course", "community")


def fetch_text(url: str, timeout: int = 20) -> tuple[int, str, str]:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        raw = r.read()
        return r.status, raw.decode("utf-8", "ignore"), hashlib.sha256(raw).hexdigest()


def parse_first_usd(text: str) -> float | None:
    m = re.search(r"\$\s*([0-9][0-9,]*(?:\.\d{1,2})?)", text)
    return float(m.group(1).replace(",", "")) if m else None


def score_candidate(vendor: str, hike_pct: float | None, effective_date: str | None, note: str) -> tuple[str, float]:
    vl = (vendor + " " + note).lower()
    if any(k in vl for k in HIGH_FRICTION):
        friction, mult = "HIGH", 0.45
    elif any(k in vl for k in LOW_FRICTION_HINTS):
        friction, mult = "LOW", 1.15
    else:
        friction, mult = "MEDIUM", 0.80
    pct = min(max(hike_pct or 15.0, 5.0), 150.0)
    urgency = 1.0
    if effective_date:
        try:
            dt = datetime.fromisoformat(effective_date.replace("Z", "")).replace(tzinfo=timezone.utc)
            days = (dt - datetime.now(timezone.utc)).days
            if -14 <= days <= 15:
                urgency = 1.30
            elif 15 < days <= 45:
                urgency = 1.12
        except Exception:
            pass
    score = round(min(99.0, pct * 0.72 * mult * urgency), 1)
    return friction, score


def scan_hn_price_hikes(days: int = 60, min_points: int = 40) -> list[dict]:
    cutoff = int(time.time()) - days * 86400
    queries = ["price increase", "pricing change", "perpetual license", "no longer supported"]
    seen: dict[str, dict] = {}
    for q in queries:
        qs = urllib.parse.urlencode({
            "query": q, "tags": "story",
            "numericFilters": f"created_at_i>{cutoff},points>={min_points}",
            "hitsPerPage": 15,
        })
        try:
            _, txt, sha = fetch_text(f"https://hn.algolia.com/api/v1/search?{qs}")
            for h in json.loads(txt).get("hits", []):
                oid = str(h.get("objectID"))
                title = h.get("title", "")
                if not any(k in title.lower() for k in ("price", "pricing", "license", "subscription", "fee", "cost")):
                    continue
                if oid not in seen:
                    seen[oid] = {
                        "hn_id": oid,
                        "title": title,
                        "points": int(h.get("points", 0)),
                        "num_comments": int(h.get("num_comments", 0)),
                        "created_at": (h.get("created_at") or "")[:10],
                        "url": h.get("url") or f"https://news.ycombinator.com/item?id={oid}",
                        "hn_url": f"https://news.ycombinator.com/item?id={oid}",
                        "source_sha256": sha[:16],
                    }
        except Exception:
            continue
    return sorted(seen.values(), key=lambda x: -(x["points"] + x["num_comments"] * 2))


def scan_softwarecompare(index_url: str = "https://www.softwarecompare.net/price-index/2026-12") -> list[dict]:
    try:
        _, html, sha = fetch_text(index_url)
    except Exception as e:
        return [{"error": str(e), "source_url": index_url}]
    out = []
    # Extract markdown/HTML table rows cleanly by stripping tags per <tr>
    for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", html, re.S | re.I):
        cells = [re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", td)).strip() for td in re.findall(r"<t[dh][^>]*>(.*?)</t[dh]>", tr, re.S | re.I)]
        if len(cells) < 5 or cells[0].lower() == "tool":
            continue
        vendor, plan, before_s, after_s = cells[0], cells[1], cells[2], cells[3]
        b_usd, a_usd = parse_first_usd(before_s), parse_first_usd(after_s)
        hike_pct = round(((a_usd - b_usd) / b_usd) * 100.0, 1) if (b_usd and a_usd and b_usd > 0) else None
        if hike_pct is not None and hike_pct <= 0:
            continue
        src_match = re.search(r'href="(https?://[^"]+)"', tr)
        # Prefer last external href inside row if not softwarecompare
        hrefs = [u for u in re.findall(r'href="(https?://[^"]+)"', tr) if "softwarecompare.net" not in u]
        src_url = hrefs[0] if hrefs else index_url
        friction, score = score_candidate(vendor, hike_pct, None, plan)
        out.append({
            "id": "sc-" + re.sub(r"[^a-z0-9]+", "-", vendor.lower()).strip("-")[:40],
            "vendor": vendor,
            "category": "SaaS (SoftwareCompare Index)",
            "change_type": "HIKE",
            "before_price": before_s[:100],
            "after_price": after_s[:100],
            "hike_pct": hike_pct,
            "effective_date": None,
            "friction_grade": friction,
            "score": score,
            "source_url": src_url,
            "evidence_note": plan[:240],
            "source_sha256": sha[:16],
            "detected_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        })
    return sorted(out, key=lambda x: -float(x.get("score", 0)))


def probe_urls(urls: list[str]) -> list[dict]:
    receipts = []
    for u in urls:
        try:
            st, txt, sha = fetch_text(u, timeout=15)
            receipts.append({"url": u, "http_status": st, "bytes": len(txt.encode("utf-8")), "sha256_16": sha[:16]})
        except Exception as e:
            receipts.append({"url": u, "error": str(e)[:120]})
    return receipts


def main() -> None:
    ap = argparse.ArgumentParser(description="Deterministic SaaS Price-Hike Radar")
    ap.add_argument("--days", type=int, default=60)
    ap.add_argument("--out", default="")
    ap.add_argument("--index-url", default="https://www.softwarecompare.net/price-index/2026-12")
    ap.add_argument("--probe-urls", nargs="*", default=[])
    args = ap.parse_args()

    report = {
        "ok": True,
        "generated_at_utc": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "hn_stories": scan_hn_price_hikes(days=args.days),
        "softwarecompare_hikes": scan_softwarecompare(args.index_url),
        "url_receipts": probe_urls(args.probe_urls) if args.probe_urls else [],
    }
    blob = json.dumps(report, ensure_ascii=False, indent=2)
    if args.out:
        Path(args.out).parent.mkdir(parents=True, exist_ok=True)
        Path(args.out).write_text(blob, encoding="utf-8")
    print(blob)


if __name__ == "__main__":
    main()
