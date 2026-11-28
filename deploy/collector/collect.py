#!/usr/bin/env python3
"""Nerd-Terminal Collector: holt Feeds + Uptime, schreibt nach Supabase, pusht per ntfy."""

import json
import os
import ssl
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
SERVICE_KEY = os.environ["SUPABASE_SERVICE_KEY"]
NTFY_URL = os.environ.get("NTFY_URL", "").rstrip("/")
GITHUB_REPO = os.environ.get("GITHUB_REPO", "FreddyAITest/scho-home-app")

CTX = ssl.create_default_context()
UA = "scho-home-collector/1.0"


def http(url, method="GET", data=None, headers=None, timeout=20):
    body = None
    if data is not None:
        body = data if isinstance(data, bytes) else json.dumps(data).encode()
    req = urllib.request.Request(url, data=body, method=method)
    req.add_header("User-Agent", UA)
    for key, value in (headers or {}).items():
        req.add_header(key, value)
    with urllib.request.urlopen(req, timeout=timeout, context=CTX) as res:
        raw = res.read()
        return res.status, raw


def api(path, method="GET", data=None, prefer=None):
    headers = {
        "apikey": SERVICE_KEY,
        "Authorization": f"Bearer {SERVICE_KEY}",
        "Content-Type": "application/json",
    }
    if prefer:
        headers["Prefer"] = prefer
    status, raw = http(f"{SUPABASE_URL}/rest/v1{path}", method, data, headers)
    return status, (json.loads(raw) if raw else None)


def fetch_hn():
    status, raw = http("https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=8")
    if status != 200:
        return []
    hits = json.loads(raw).get("hits", [])
    items = []
    for hit in hits:
        ext = str(hit.get("objectID"))
        items.append(
            {
                "source": "hackernews",
                "external_id": ext,
                "title": hit.get("title") or "(ohne Titel)",
                "url": hit.get("url") or f"https://news.ycombinator.com/item?id={ext}",
                "summary": None,
                "published_at": hit.get("created_at"),
            }
        )
    return items


def fetch_github():
    status, raw = http(
        f"https://api.github.com/repos/{GITHUB_REPO}/releases?per_page=3",
        headers={"Accept": "application/vnd.github+json"},
    )
    if status == 404:
        print("github: repo nicht öffentlich", file=sys.stderr)
        return []
    if status != 200:
        return []
    releases = json.loads(raw)
    items = []
    for rel in releases:
        ext = str(rel.get("id"))
        items.append(
            {
                "source": "github-release",
                "external_id": ext,
                "title": rel.get("name") or rel.get("tag_name") or "(release)",
                "url": rel.get("html_url"),
                "summary": (rel.get("body") or "")[:400] or None,
                "published_at": rel.get("published_at"),
            }
        )
    return items


def existing_ids(pairs):
    if not pairs:
        return set()
    found = set()
    for source, ext in pairs:
        path = (
            "/feed_items?select=external_id&source=eq."
            f"{urllib.parse.quote(source)}&external_id=eq.{urllib.parse.quote(ext)}"
        )
        status, rows = api(path)
        if status == 200 and rows:
            found.add((source, ext))
    return found


def store(items):
    if not items:
        return []
    status, rows = api(
        "/feed_items?on_conflict=source,external_id",
        method="POST",
        data=items,
        prefer="resolution=ignore-duplicates,return=representation",
    )
    if status not in (200, 201):
        print(f"insert failed: {status}", file=sys.stderr)
        return []
    return rows or []


def check(url, headers=None):
    start = time.time()
    try:
        status, _ = http(url, method="GET", timeout=15, headers=headers)
        ms = int((time.time() - start) * 1000)
        return status < 400, ms, f"http {status}"
    except Exception as exc:  # noqa: BLE001
        ms = int((time.time() - start) * 1000)
        return False, ms, type(exc).__name__


def store_status():
    checks = {
        "app": ("https://app.scho-home.de/", None),
        "vault": ("https://vault.scho-home.de/", None),
        "supabase": (f"{SUPABASE_URL}/rest/v1/", {"apikey": SERVICE_KEY}),
    }
    rows = []
    for name, (url, headers) in checks.items():
        ok, ms, detail = check(url, headers)
        rows.append(
            {
                "name": name,
                "ok": ok,
                "latency_ms": ms,
                "detail": detail,
                "checked_at": datetime.now(timezone.utc).isoformat(),
            }
        )
    api(
        "/service_status?on_conflict=name",
        method="POST",
        data=rows,
        prefer="resolution=merge-duplicates,return=minimal",
    )
    return rows


def notify(items):
    if not NTFY_URL or not items:
        return
    for item in items[:5]:
        try:
            payload = json.dumps(
                {
                    "title": f"[{item['source']}] {item['title'][:80]}",
                    "message": (item.get("summary") or item["title"])[:300],
                    "click": item.get("url") or "",
                    "tags": ["newspaper"],
                }
            ).encode()
            http(NTFY_URL, method="POST", data=payload)
        except Exception as exc:  # noqa: BLE001
            print(f"ntfy failed: {exc}", file=sys.stderr)


def main():
    items = []
    for fetch in (fetch_hn, fetch_github):
        try:
            items.extend(fetch())
        except Exception as exc:  # noqa: BLE001
            print(f"{fetch.__name__} failed: {exc}", file=sys.stderr)
    seen = existing_ids([(i["source"], i["external_id"]) for i in items])
    fresh = [i for i in items if (i["source"], i["external_id"]) not in seen]
    stored = store(items)
    status_rows = store_status()
    down = [r["name"] for r in status_rows if not r["ok"]]
    if down and NTFY_URL:
        try:
            http(
                NTFY_URL,
                method="POST",
                data=json.dumps(
                    {
                        "title": "Dienst down",
                        "message": ", ".join(down),
                        "priority": 4,
                        "tags": ["warning"],
                    }
                ).encode(),
            )
        except Exception as exc:  # noqa: BLE001
            print(f"ntfy alert failed: {exc}", file=sys.stderr)
    notify(fresh)
    print(
        json.dumps(
            {
                "fetched": len(items),
                "new": len(fresh),
                "stored": len(stored),
                "down": down,
            }
        )
    )


if __name__ == "__main__":
    main()
