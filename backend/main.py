"""Read-only search across fictional posts written for this demo."""
import re

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

app = FastAPI(title="AMANET Demo Search")

POSTS = (
    ("garden", "Sample neighborhood board", "We just got the keys to our first home! What would you plant in a tiny garden? #FirstHome"),
    ("bakery", "Sample makers forum", "Our neighborhood bakery opens on Saturday. Any tips for a first market stall? #NewBusiness"),
    ("studio", "Sample community journal", "Turning the spare room in our first home into a pottery studio. #NewBusiness #Pottery"),
    ("meetup", "Sample events board", "Planning a coffee meetup for local founders next month. #NewBusinessNetwork"),
    ("repair", "Sample neighborhood board", "Does anyone know a good way to repair a wobbly bookshelf? #Repair"),
)


class SearchResult(BaseModel):
    id: str
    source: str
    text: str
    matched_terms: list[str]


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
            results.append(SearchResult(id=post_id, source=source, text=text, matched_terms=matches))
    return results
