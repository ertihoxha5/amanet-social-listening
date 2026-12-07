# amanet-social-listening

## Checkpoint 3 · Demo and live hashtag search

Demo Mode opens by default. Search seven fictional posts by keyword or hashtag and review suggested replies. Choose **Live (Mastodon)** to read one public hashtag timeline. Both modes use the same review controls. All sample text and reply rules live in `backend/main.py`.

### Run on Windows

Open two PowerShell terminals in the repository root. The commands below use the virtual environment's Python directly, so activation is optional.

**Terminal 1 — install and start the API**

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --app-dir backend --host 127.0.0.1 --port 8000 --no-access-log
```

**Terminal 2 — install and start the frontend**

```powershell
npm ci --prefix frontend
npm run dev --prefix frontend
```

Open [the local demo](http://127.0.0.1:5173). Vite proxies `GET /api/search?q=...` to the API on port 8000. On later runs, use just the last command in each terminal. Press Ctrl+C in each terminal to stop.

### Try a demo search

| Input | Expected result |
| --- | --- |
| `first home` | Two posts about a garden and a pottery studio |
| `#newbusiness` | Two posts about a bakery and a pottery studio. The longer tag `#NewBusinessNetwork` is excluded. |
| ` FIRST HOME , #NewBusiness ` | Three distinct posts. The studio matches both terms. |
| `lunar observatory` | No matches |
| `#update` | Needs manual review, with an empty editor |
| `#bereavement` | Do not contact, with a reason and no editor or draft |

The API trims and case-folds comma-separated terms, drops blanks and repeated terms, then checks each post once. Keywords match literal text anywhere. Hashtags match a complete token made of a hash followed by letters, digits or underscores. Results include each post's sample source, text and matched terms. An empty query returns HTTP 400. A valid query with zero matches returns HTTP 200 and an empty list.

### Try a live search

Start the same two services, choose **Live (Mastodon)** and enter `#gardening`. Live accepts a single hashtag beginning with `#` and followed by 1–64 ASCII letters, digits or underscores. The browser checks the input before submitting. This mode reads a tag timeline rather than searching full post text.

The local route `GET /api/live/search?q=%23gardening` makes one anonymous GET to the fixed mastodon.social timeline. It requests five statuses, caps the response body at 512,000 bytes and uses a 10-second network inactivity timeout. It does not follow redirects, retry or fetch additional pages. Results reflect what that server currently knows about the tag. [Official hashtag timeline documentation](https://docs.joinmastodon.org/methods/timelines/#tag)

The adapter discards boosts and nonpublic posts, requires visible text and an HTTP(S) original link, and deduplicates by the server's status ID. Each card shows up to 500 characters of plain text, the original link and a timestamp when supplied. The app discards profile fields and holds results and review decisions in memory.

A successful search can yield zero eligible posts (HTTP 200). Rate limiting produces HTTP 429. Timeouts, unexpected HTTP responses and malformed payloads produce HTTP 503. Live errors never return fictional results.

Sensitivity flags, content warnings and the existing bereavement rule produce **Do not contact** with no draft. Live suggestions require a more specific phrase supporting a demo reply. A bare topic mention or a truncated post requires manual review unless blocked. These checks have limited vocabulary and can miss context.

### Verify from the repository root

**Walk through a review**

1. Search for `first home`. Edit the garden reply and approve it. Edit it again and check that its status returns to Pending review.
2. Reject the reply. Reopen it and check that your wording is preserved. Clear the field or enter only spaces and check that Approve is disabled.
3. Search for a different topic, then return to the garden post. Its review stays with its post ID. Refresh and search again to restore the initial suggestion.
4. Search for `#update`. You can reject the post or write your own reply for review. Search for `#bereavement` and check that only the reason is shown alongside the post.

Approval is a local review decision and never sends a message. React holds edits and decisions in page memory. Refreshing discards them. Restart the API if you still have the Checkpoint 1 backend running.

**Prototype limits**

The API checks for the word fragment `bereavement` first. It then checks for five literal topic phrases, each paired with a hand-written suggestion. Unrecognized wording gets manual review. These rules can miss sensitive situations expressed in other words or flag a harmless mention. Reviewers should read the entire post before approving any draft.

**Automated checks**

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s backend -v
npm run build --prefix frontend
```

The tests call the FastAPI endpoint in-process. The frontend build type-checks the React code and writes the bundle to the ignored `frontend/dist` directory.
