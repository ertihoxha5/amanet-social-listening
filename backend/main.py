"""Read-only search across fictional posts written for this demo."""
import re
from typing import Literal

from fastapi import FastAPI, HTTPException, Response
from mastodon import fetch_hashtag
from pydantic import BaseModel

app = FastAPI(title="AMANET Demo Search")

POSTS = (
    ("garden", "Sample neighborhood board", "We just got the keys to our first home! What would you plant in a tiny garden? #FirstHome"),
    ("bakery", "Sample makers forum", "Our neighborhood bakery opens on Saturday. Any tips for a first market stall? #NewBusiness"),
    ("studio", "Sample community journal", "Turning the spare room in our first home into a pottery studio. #NewBusiness #Pottery"),
    ("meetup", "Sample events board", "Planning a coffee meetup for local founders next month. #NewBusinessNetwork"),
    ("repair", "Sample neighborhood board", "Does anyone know a good way to repair a wobbly bookshelf? #Repair"),
    ("update", "Sample community journal", "More soon. #Update"),
    ("loss", "Sample community journal", "Taking time away after a family bereavement. #Bereavement"),
)


class Suggestion(BaseModel):
    status: Literal["Pending review", "Needs manual review", "Do not contact"]
    draft: str | None = None
    reason: str | None = None


def suggest_reply(text: str, *, live: bool = False) -> Suggestion:
    folded = text.casefold()
    if "bereavement" in folded:
        return Suggestion(status="Do not contact", reason="The post mentions bereavement.")

    # Demo topic, stronger live context, and the shared reply.
    rules = (
        ("tiny garden", "what would you plant in a tiny garden",
         "For a tiny garden, a pot of herbs could be a good start. How much sun does the space get?"),
        ("first market stall", "tips for a first market stall",
         "For a first market stall, a clear price list can help people browse. What are you planning to bring?"),
        ("pottery studio", "our first home into a pottery studio",
         "What would you like to make first in your pottery studio?"),
        ("coffee meetup", "planning a coffee meetup",
         "What would you like people to take away from the coffee meetup?"),
        ("wobbly bookshelf", "repair a wobbly bookshelf",
         "Does the whole bookshelf rock, or does one shelf shift? That detail could help narrow down the cause."),
    )
    for topic, context, draft in rules:
        if (context if live else topic) in folded:
            return Suggestion(status="Pending review", draft=draft)
    return Suggestion(status="Needs manual review", reason="No supported detail for a suggested reply.")


class SearchResult(BaseModel):
    id: str
    source: str
    text: str
    matched_terms: list[str]
    suggestion: Suggestion


@app.get("/api/search")
def search(q: str = "") -> list[SearchResult]:
    terms = list(dict.fromkeys(t.strip().casefold() for t in q.split(",") if t.strip()))
    if not terms:
        raise HTTPException(status_code=400, detail="Enter at least one keyword or hashtag.")

    results = []
    for post_id, source, text in POSTS:
        folded = text.casefold()
        hashtags = set(re.findall(r"#\w+", folded))
        matches = [term for term in terms if (term in hashtags if term.startswith("#") else term in folded)]
        if matches:
            results.append(SearchResult(id=post_id, source=source, text=text, matched_terms=matches,
                                        suggestion=suggest_reply(text)))
    return results


class LiveResult(SearchResult):
    url: str
    timestamp: str | None


@app.get("/api/live/search")
def live_search(response: Response, q: str = "") -> list[LiveResult]:
    response.headers["Cache-Control"] = "no-store"
    tag = q.strip()
    results = []
    for post in fetch_hashtag(tag):
        suggestion = suggest_reply(post.text, live=True)
        if post.warned:
            suggestion = Suggestion(status="Do not contact", reason="This post has a sensitive flag or content warning.")
        elif len(post.text) > 500 and suggestion.status == "Pending review":
            suggestion = Suggestion(status="Needs manual review", reason="Read the full post before drafting.")
        excerpt = post.text if len(post.text) <= 500 else post.text[:499] + "…"
        results.append(LiveResult(id=post.id, text=excerpt, source="Mastodon · mastodon.social",
                                  url=post.url, timestamp=post.timestamp, matched_terms=[tag],
                                  suggestion=suggestion))
    return results
