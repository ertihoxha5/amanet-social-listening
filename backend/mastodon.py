"""Read one bounded page of public statuses from mastodon.social."""
import json
import re
from dataclasses import dataclass
from datetime import datetime
from html.parser import HTMLParser
from urllib.parse import urlsplit

import httpx
from fastapi import HTTPException

LIMIT = 5
MAX_BYTES = 512_000
UNAVAILABLE = "The Mastodon timeline is unavailable or returned an invalid response."


class PlainText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.hidden = False

    def handle_starttag(self, tag, attrs):
        if tag in {"script", "style"}:
            self.hidden = True
        if tag in {"p", "br", "div", "li"}:
            self.parts.append(" ")

    def handle_endtag(self, tag):
        if tag in {"script", "style"}:
            self.hidden = False
        if tag in {"p", "div", "li"}:
            self.parts.append(" ")

    def handle_data(self, data):
        if not self.hidden:
            self.parts.append(data)


@dataclass
class PublicPost:
    id: str
    text: str
    url: str
    timestamp: str | None
    warned: bool


def original_url(value):
    if not isinstance(value, str) or re.search(r"[\s\\\x00-\x1f\x7f]", value):
        return None
    try:
        parsed = urlsplit(value)
        if parsed.scheme in {"https", "http"} and parsed.hostname and parsed.username is None:
            return value
    except ValueError:
        pass
    return None


def normalize(rows) -> list[PublicPost]:
    if not isinstance(rows, list):
        raise ValueError("Expected an array")
    posts = {}
    for row in rows[:LIMIT]:
        if not isinstance(row, dict) or not isinstance(row.get("visibility"), str) or "reblog" not in row:
            raise ValueError("Invalid status")
        if row["visibility"] != "public" or row["reblog"] is not None:
            continue
        for key in ("id", "content", "spoiler_text"):
            if not isinstance(row.get(key), str):
                raise ValueError("Invalid status field")
        if not re.fullmatch(r"[0-9]+", row["id"]) or not isinstance(row.get("sensitive"), bool):
            raise ValueError("Invalid status metadata")
        url = original_url(row.get("url"))
        parser = PlainText()
        parser.feed(row["content"])
        parser.close()
        text = " ".join("".join(parser.parts).split())
        if not text or not url:
            continue
        timestamp = row.get("created_at")
        if timestamp is not None:
            if not isinstance(timestamp, str):
                raise ValueError("Invalid timestamp")
            datetime.fromisoformat(timestamp)
        post_id = "mastodon.social:" + row["id"]
        warned = row["sensitive"] or bool(row["spoiler_text"].strip())
        if post_id not in posts or warned:
            posts[post_id] = PublicPost(post_id, text, url, timestamp, warned)
    return list(posts.values())


def fetch_hashtag(tag: str) -> list[PublicPost]:
    if not re.fullmatch(r"#[A-Za-z0-9_]{1,64}", tag):
        raise HTTPException(400, "Enter one hashtag, for example #gardening.")
    url = "https://mastodon.social/api/v1/timelines/tag/" + tag[1:]
    try:
        with httpx.Client(timeout=10, follow_redirects=False, trust_env=False) as client:
            with client.stream("GET", url, params={"limit": LIMIT},
                               headers={"Accept": "application/json", "Accept-Encoding": "identity"}) as response:
                if response.status_code == 429:
                    raise HTTPException(429, "Mastodon rate limit reached. Try again later.")
                if response.status_code != 200 or response.headers.get("content-encoding", "identity") != "identity":
                    raise HTTPException(503, UNAVAILABLE)
                body = bytearray()
                for chunk in response.iter_bytes(chunk_size=16_384):
                    if len(body) + len(chunk) > MAX_BYTES:
                        raise HTTPException(503, UNAVAILABLE)
                    body.extend(chunk)
        return normalize(json.loads(body))
    except (httpx.HTTPError, ValueError, RecursionError, AssertionError):
        # Never forward upstream bodies or exception details containing real data.
        raise HTTPException(503, UNAVAILABLE) from None
