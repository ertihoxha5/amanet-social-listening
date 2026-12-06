# amanet-social-listening

## Checkpoint 1 · Demo search

Search five fictional posts by keyword or hashtag. The React screen sends a read-only request to FastAPI. All sample text lives in `backend/main.py`. Running a search only reads those samples.

### Run on Windows

Open two PowerShell terminals in the repository root. The commands below use the virtual environment's Python directly, so activation is optional.

**Terminal 1 — install and start the API**

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --app-dir backend --host 127.0.0.1 --port 8000
```

**Terminal 2 — install and start the frontend**

```powershell
npm ci --prefix frontend
npm run dev --prefix frontend
```

Open [the local demo](http://127.0.0.1:5173). Vite proxies `GET /api/search?q=...` to the API on port 8000. On later runs, use just the last command in each terminal. Press Ctrl+C in each terminal to stop.

### Try a search

| Input | Expected result |
| --- | --- |
| `first home` | Two posts about a garden and a pottery studio |
| `#newbusiness` | Two posts about a bakery and a pottery studio. The longer tag `#NewBusinessNetwork` is excluded. |
| ` FIRST HOME , #NewBusiness ` | Three distinct posts. The studio matches both terms. |
| `lunar observatory` | No matches |

The API trims and case-folds comma-separated terms, drops blanks and repeated terms, then checks each post once. Keywords match literal text anywhere. Hashtags match a complete token made of a hash followed by letters, digits or underscores. Results include each post's sample source, text and matched terms. An empty query returns HTTP 400. A valid query with zero matches returns HTTP 200 and an empty list.

### Verify from the repository root

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s backend -v
npm run build --prefix frontend
```

The tests call the FastAPI endpoint in-process. The frontend build type-checks the React code and writes the bundle to the ignored `frontend/dist` directory.
