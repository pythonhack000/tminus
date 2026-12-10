#!/usr/bin/env python3
"""Collect what users say about a product and score it, from open review sources.

Usage: reviews.py "<product name>" [--domain <site>] [--play <package id>] [--reddit-subs a,b] [--pages N]

Sources, all public and open to automated reads:
  - App Store: rating, rating count and up to 500 latest reviews with stars (iTunes search + RSS feed).
  - Google Play: rating and rating count from the app page, and the latest reviews with stars from the
    endpoint the Play web page itself loads them from.
  - Hacker News: comments that mention the product (Algolia API).
  - Reddit: comments that mention the product, from the PullPush archive (lags the live site by weeks).
  - Trustpilot: TrustScore, review count and the latest reviews through the official Data Solutions API,
    only when TRUSTPILOT_API_KEY is set and --domain names the company's site. Its web pages block
    automated reads, so without a key use web search snippets for its score.

Prints one JSON object: per-source ratings, a blended score out of 5, complaint themes counted
over 1 and 2 star reviews and complaining comments, and sample complaints from each source to quote.
"""
from __future__ import annotations

import argparse
import html
import json
import os
import re
import ssl
import sys
import urllib.parse
import urllib.request
from typing import Any

USER_AGENT = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 Chrome/131 Safari/537.36"
TIMEOUT_SECONDS = 30
LOW_STARS = 2
SAMPLES_PER_SOURCE = 3
PLAY_PAGES = 5
PLAY_PAGE_SIZE = 40
REDDIT_HITS = 100
EMPTY_PAGES_TO_STOP = 3
SAMPLE_CHARS = 280
HN_HITS = 50

THEMES: dict[str, tuple[str, ...]] = {
    "pricing": ("expensive", "price", "pricing", "overpriced", "cost", "pay more", "too much money", "subscription"),
    "billing": ("charged", "refund", "billing", "auto-renew", "cancel", "cancellation", "trial"),
    "support": ("support", "customer service", "no response", "never replied", "ticket", "help desk"),
    "bugs": ("bug", "crash", "broken", "glitch", "doesn't work", "does not work", "error", "freezes"),
    "sync": ("sync", "lost data", "lost my", "deleted", "offline", "not saving"),
    "speed": ("slow", "lag", "loading", "takes forever"),
    "ux": ("confusing", "clunky", "hard to use", "not intuitive", "cluttered", "ugly"),
    "missing": ("missing", "wish it had", "no way to", "can't even", "cannot even", "lacks", "feature request"),
    "updates": ("update ruined", "new update", "latest update", "since the update", "redesign"),
}
COMPLAINT_WORDS = ("hate", "terrible", "awful", "worst", "switched", "alternative", "frustrat", "annoying",
                   "garbage", "useless", "expensive", "overpriced", "broken", "cancel")


SYSTEM_CA_BUNDLE = "/etc/ssl/cert.pem"


def tls_context() -> ssl.SSLContext:
    """Verify certificates; fall back to the system bundle when this Python ships none (python.org macOS)."""
    context = ssl.create_default_context()
    if not context.cert_store_stats()["x509_ca"] and os.path.exists(SYSTEM_CA_BUNDLE):
        context.load_verify_locations(SYSTEM_CA_BUNDLE)
    return context


TLS = tls_context()


def fetch(url: str, headers: dict[str, str] | None = None) -> str:
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, **(headers or {})})
    with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS, context=TLS) as response:
        return response.read().decode("utf-8", "replace")


def fetch_json(url: str, headers: dict[str, str] | None = None) -> Any:
    return json.loads(fetch(url, headers))


def post_form(url: str, fields: dict[str, str]) -> str:
    body = urllib.parse.urlencode(fields).encode()
    request = urllib.request.Request(url, data=body, headers={
        "User-Agent": USER_AGENT, "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8"})
    with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS, context=TLS) as response:
        return response.read().decode("utf-8", "replace")


def low_share(reviews: list[dict[str, Any]]) -> float | None:
    low = [r for r in reviews if r["stars"] <= LOW_STARS]
    return round(len(low) / len(reviews), 2) if reviews else None


def low_texts(reviews: list[dict[str, Any]]) -> list[str]:
    return [f"{r['title']}. {r['text']}".lstrip(". ") for r in reviews if r["stars"] <= LOW_STARS]


def clip(text: str) -> str:
    flat = " ".join(text.split())
    return flat if len(flat) <= SAMPLE_CHARS else flat[: SAMPLE_CHARS - 1] + "…"


def themes_in(texts: list[str]) -> dict[str, int]:
    counts = {name: 0 for name in THEMES}
    for text in texts:
        lowered = text.lower()
        for name, words in THEMES.items():
            if any(word in lowered for word in words):
                counts[name] += 1
    return {name: n for name, n in sorted(counts.items(), key=lambda item: -item[1]) if n > 0}


def parse_rss_reviews(feed: dict[str, Any]) -> list[dict[str, Any]]:
    entries = feed.get("feed", {}).get("entry", [])
    if isinstance(entries, dict):
        entries = [entries]
    reviews = []
    for entry in entries:
        rating = entry.get("im:rating", {}).get("label")
        if rating is None:
            continue
        reviews.append({
            "stars": int(rating),
            "title": entry.get("title", {}).get("label", ""),
            "text": entry.get("content", {}).get("label", ""),
        })
    return reviews


def collect_pages(fetch_page, pages: int) -> list[dict[str, Any]]:
    """Apple sometimes serves an empty page in the middle of the feed; stop only after three in a row."""
    reviews: list[dict[str, Any]] = []
    empty_in_a_row = 0
    for page in range(1, pages + 1):
        batch = fetch_page(page)
        empty_in_a_row = 0 if batch else empty_in_a_row + 1
        if empty_in_a_row >= EMPTY_PAGES_TO_STOP:
            break
        reviews.extend(batch)
    return reviews


def app_store_reviews(app_id: int, pages: int) -> list[dict[str, Any]]:
    def fetch_page(page: int) -> list[dict[str, Any]]:
        url = f"https://itunes.apple.com/us/rss/customerreviews/page={page}/id={app_id}/sortBy=mostRecent/json"
        return parse_rss_reviews(fetch_json(url))
    return collect_pages(fetch_page, pages)


def app_store(product: str, pages: int) -> dict[str, Any]:
    query = urllib.parse.urlencode({"term": product, "entity": "software", "limit": 1})
    results = fetch_json(f"https://itunes.apple.com/search?{query}").get("results", [])
    if not results:
        return {"found": False}
    app = results[0]
    reviews = app_store_reviews(app["trackId"], pages)
    return {
        "found": True,
        "name": app.get("trackName"),
        "url": app.get("trackViewUrl"),
        "rating": round(float(app.get("averageUserRating", 0)), 2),
        "ratings": app.get("userRatingCount", 0),
        "price": app.get("formattedPrice"),
        "recent_reviews": len(reviews),
        "recent_low_share": low_share(reviews),
        "low_texts": low_texts(reviews),
    }


def parse_play_rating(page: str) -> dict[str, Any]:
    for block in re.findall(r'<script type="application/ld\+json"[^>]*>(.*?)</script>', page, re.S):
        try:
            data = json.loads(block)
        except json.JSONDecodeError:
            continue
        rating = data.get("aggregateRating") if isinstance(data, dict) else None
        if rating:
            return {"name": data.get("name"), "rating": round(float(rating["ratingValue"]), 2),
                    "ratings": int(rating.get("ratingCount", 0))}
    return {}


def find_play_id(product: str) -> str | None:
    query = urllib.parse.urlencode({"q": product, "c": "apps", "hl": "en", "gl": "us"})
    match = re.search(r"/store/apps/details\?id=([\w.]+)", fetch(f"https://play.google.com/store/search?{query}"))
    return match.group(1) if match else None


PLAY_REVIEWS_URL = "https://play.google.com/_/PlayStoreUi/data/batchexecute?hl=en&gl=us"


def parse_play_reviews(raw: str) -> tuple[list[dict[str, Any]], str | None]:
    """Reads one page of the Play reviews response: ([{stars, title, text}], next page token)."""
    outer = json.loads(raw.split("\n", 2)[2] if raw.startswith(")]}'") else raw)
    payload = outer[0][2]
    if not payload:
        return [], None
    inner = json.loads(payload)
    items = inner[0] or []
    reviews = [{"stars": int(item[2]), "title": "", "text": item[4] or ""}
               for item in items if isinstance(item, list) and len(item) > 4 and item[2]]
    token = inner[-1][1] if len(inner) > 1 and isinstance(inner[-1], list) and len(inner[-1]) > 1 else None
    return reviews, token


def play_reviews(package: str) -> list[dict[str, Any]]:
    reviews: list[dict[str, Any]] = []
    token = None
    for _ in range(PLAY_PAGES):
        page = json.dumps([None, None, [2, 2, [PLAY_PAGE_SIZE, None, token], None, []], [package, 7]])
        batch, token = parse_play_reviews(post_form(PLAY_REVIEWS_URL, {
            "f.req": json.dumps([[["UsvDTd", page, None, "generic"]]])}))
        reviews.extend(batch)
        if not token or not batch:
            break
    return reviews


def google_play(product: str, package: str | None) -> dict[str, Any]:
    package = package or find_play_id(product)
    if not package:
        return {"found": False}
    url = f"https://play.google.com/store/apps/details?id={package}&hl=en&gl=us"
    parsed = parse_play_rating(fetch(url))
    reviews = play_reviews(package)
    return {"found": bool(parsed), "id": package, "url": url, **parsed, "recent_reviews": len(reviews),
            "recent_low_share": low_share(reviews), "low_texts": low_texts(reviews)}


def hacker_news(product: str) -> dict[str, Any]:
    query = urllib.parse.urlencode({"query": product, "tags": "comment", "hitsPerPage": HN_HITS})
    hits = fetch_json(f"https://hn.algolia.com/api/v1/search?{query}").get("hits", [])
    texts = [html.unescape(re.sub(r"<[^>]+>", " ", hit.get("comment_text") or "")) for hit in hits]
    complaints = [t for t in texts if is_complaint(t)]
    return {"mentions": len(texts), "complaints": len(complaints), "complaint_texts": complaints}


def is_complaint(text: str) -> bool:
    lowered = text.lower()
    return any(word in lowered for word in COMPLAINT_WORDS)


def reddit(product: str, subs: list[str]) -> dict[str, Any]:
    base = {"q": f'"{product}"', "size": REDDIT_HITS, "sort": "desc"}
    queries = [{**base, "subreddit": sub} for sub in subs] or [base]
    comments, failed = [], []
    for query in queries:
        url = f"https://api.pullpush.io/reddit/search/comment/?{urllib.parse.urlencode(query)}"
        try:
            comments.extend(fetch_json(url).get("data", []))
        except Exception as error:  # the archive is slow; keep the subreddits that answered
            failed.append(f"{query.get('subreddit', 'all')}: {type(error).__name__}")
    if failed and not comments:
        raise RuntimeError("; ".join(failed))
    texts = [c.get("body") or "" for c in comments if product.lower() in (c.get("body") or "").lower()]
    complaints = [t for t in texts if is_complaint(t)]
    return {"mentions": len(texts), "complaints": len(complaints), "complaint_texts": complaints,
            "failed": failed, "note": "PullPush archive; lags the live site by weeks"}


TRUSTPILOT_API = "https://datasolutions.trustpilot.com/v1"


def first(data: dict[str, Any], *keys: str) -> Any:
    for key in keys:
        if data.get(key) is not None:
            return data[key]
    return None


def parse_trustpilot_unit(unit: dict[str, Any]) -> dict[str, Any]:
    reviews = first(unit, "numberOfReviews", "reviewCount", "totalNumberOfReviews")
    if isinstance(reviews, dict):
        reviews = first(reviews, "total", "usedForTrustScoreCalculation")
    return {
        "name": unit.get("displayName"),
        "trust_score": first(unit, "trustScore", "score"),
        "rating": first(unit, "stars", "starRating"),
        "ratings": int(reviews) if reviews is not None else 0,
    }


def parse_trustpilot_reviews(payload: dict[str, Any]) -> list[dict[str, Any]]:
    items = payload.get("reviews", []) if isinstance(payload, dict) else payload
    return [{"stars": int(item.get("stars", 0)), "title": item.get("title") or "", "text": item.get("text") or ""}
            for item in items if isinstance(item, dict)]


def trustpilot(domain: str | None, api_key: str | None) -> dict[str, Any]:
    if not api_key or not domain:
        return {"found": False, "skipped": "needs TRUSTPILOT_API_KEY and --domain"}
    headers = {"apikey": api_key}
    query = urllib.parse.urlencode({"domain": domain})
    units = fetch_json(f"{TRUSTPILOT_API}/business-units?{query}", headers).get("businessUnits", [])
    if not units:
        return {"found": False, "domain": domain}
    unit_id = units[0]["id"]
    details = parse_trustpilot_unit(fetch_json(f"{TRUSTPILOT_API}/business-units/{unit_id}", headers))
    latest = parse_trustpilot_reviews(fetch_json(f"{TRUSTPILOT_API}/business-units/{unit_id}/reviews/latest", headers))
    return {"found": True, "domain": domain, "url": f"https://www.trustpilot.com/review/{domain}", **details,
            "latest_reviews": len(latest), "low_texts": low_texts(latest)}


def blended_score(sources: list[dict[str, Any]]) -> float | None:
    rated = [(s["rating"], s["ratings"]) for s in sources if s.get("rating") and s.get("ratings")]
    total = sum(count for _, count in rated)
    return round(sum(r * c for r, c in rated) / total, 2) if total else None


def safely(name: str, errors: dict[str, str], call, *args) -> dict[str, Any]:
    try:
        return call(*args)
    except Exception as error:  # one dead source must not sink the report
        errors[name] = f"{type(error).__name__}: {error}"
        return {"found": False}


def complaints_by_source(sources: dict[str, dict[str, Any]]) -> dict[str, list[str]]:
    """Takes the complaint texts out of each source, so the printed report stays short."""
    return {name: source.pop("low_texts", []) + source.pop("complaint_texts", []) for name, source in sources.items()}


def report(product: str, package: str | None, pages: int, domain: str | None = None,
           subs: list[str] | None = None) -> dict[str, Any]:
    errors: dict[str, str] = {}
    sources = {
        "trustpilot": safely("trustpilot", errors, trustpilot, domain, os.environ.get("TRUSTPILOT_API_KEY")),
        "app_store": safely("app_store", errors, app_store, product, pages),
        "google_play": safely("google_play", errors, google_play, product, package),
        "hacker_news": safely("hacker_news", errors, hacker_news, product),
        "reddit": safely("reddit", errors, reddit, product, subs or []),
    }
    complaints = complaints_by_source(sources)
    every_complaint = [text for texts in complaints.values() for text in texts]
    return {
        "product": product,
        "score": blended_score([sources["app_store"], sources["google_play"], sources["trustpilot"]]),
        **sources,
        "themes": themes_in(every_complaint),
        "samples": {name: [clip(t) for t in texts[:SAMPLES_PER_SOURCE]] for name, texts in complaints.items() if texts},
        "errors": errors,
    }


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("product")
    parser.add_argument("--domain", help="the company's site, e.g. getjobber.com, for Trustpilot")
    parser.add_argument("--play", help="Google Play package id, when search picks the wrong app")
    parser.add_argument("--reddit-subs", default="", help="comma list of subreddits, when the name is a common word")
    parser.add_argument("--pages", type=int, default=10, help="App Store review pages, 50 reviews each (max 10)")
    args = parser.parse_args(argv)
    subs = [sub.strip() for sub in args.reddit_subs.split(",") if sub.strip()]
    result = report(args.product, args.play, max(1, min(args.pages, 10)), args.domain, subs)
    print(json.dumps(result, ensure_ascii=False, indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
