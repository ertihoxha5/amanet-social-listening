import { useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ReviewCard, ReviewBadge, reviewStatus, type Post, type Review } from './ReviewCard'
import './style.css'

type Outcome =
  | { kind: 'idle' | 'loading' | 'invalid' | 'error' | 'limited' }
  | { kind: 'ready'; query: string; posts: Post[] }

function App() {
  const [live, setLive] = useState(false)
  const [query, setQuery] = useState('')
  const [outcome, setOutcome] = useState<Outcome>({ kind: 'idle' })
  const [reviews, setReviews] = useState<Record<string, Review>>({})
  const field = useRef<HTMLInputElement>(null)
  const pane = useRef<HTMLElement>(null)
  const [selectedId, setSelectedId] = useState('')
  const posts = outcome.kind === 'ready' ? outcome.posts : []
  const selected = posts.find(post => post.id === selectedId)
  const busy = outcome.kind === 'loading'

  async function search(value: string) {
    setQuery(value)
    const valid = live ? /^#[A-Za-z0-9_]{1,64}$/.test(value.trim()) : value.split(',').some(term => term.trim())
    if (!valid) {
      setOutcome({ kind: 'invalid' })
      field.current?.focus()
      return
    }
    setOutcome({ kind: 'loading' })
    try {
      const path = live ? '/api/live/search?' : '/api/search?'
      const response = await fetch(path + new URLSearchParams({ q: value.trim() }), { cache: 'no-store' })
      if (live && response.status === 429) {
        setOutcome({ kind: 'limited' })
        return
      }
      if (!response.ok) throw new Error('Search failed')
      const posts: Post[] = await response.json()
      setSelectedId(posts[0]?.id ?? '')
      setOutcome({ kind: 'ready', query: value.trim(), posts })
    } catch {
      setOutcome({ kind: 'error' })
    }
  }

  return <>
    <header><div className="bar">
      <span className="brand">Social Listening</span>
      <span className="quiet">Review only · Nothing is sent</span>
    </div></header>
    <main>
      <h1>Review inbox</h1>
      <form aria-label="Search posts" onSubmit={event => { event.preventDefault(); void search(query) }}>
        <div className="search-row">
        <div className="control"><label htmlFor="source">Source</label>
          <select id="source" disabled={busy} value={live ? 'live' : 'demo'} onChange={event => {
            setLive(event.target.value === 'live')
            setQuery('')
            setOutcome({ kind: 'idle' })
          }}>
            <option value="demo">Demo</option><option value="live">Live (Mastodon)</option>
          </select>
        </div>
        <div className="control"><label htmlFor="query">{live ? 'Hashtag' : 'Keywords or hashtags'}</label>
          <input id="query" ref={field} value={query} onChange={event => {
            setQuery(event.target.value)
            if (outcome.kind === 'invalid') setOutcome({ kind: 'idle' })
          }} aria-describedby={outcome.kind === 'invalid' ? 'hint validation' : 'hint'}
            aria-invalid={outcome.kind === 'invalid'} placeholder={live ? '#gardening' : 'e.g. first home, #newbusiness'} type="search" />
        </div>
          <button className="primary" disabled={busy}>{busy ? 'Searching…' : 'Search'}</button>
        </div>
        <p id="hint">{live ? 'Search one public Mastodon hashtag. Use # followed by 1–64 letters (A–Z), digits or underscores. Full-text search is unavailable.' : 'Search fictional demo posts. Separate keywords or hashtags with commas.'}</p>
        {outcome.kind === 'invalid' && <p id="validation" role="alert">{live ? 'Enter one hashtag, for example #gardening.' : 'Enter at least one keyword or hashtag.'}</p>}
        <div className="examples"><span>Try a search</span>{(live ? ['#gardening'] : ['first home', '#newbusiness']).map(sample =>
          <button type="button" key={sample} disabled={busy} onClick={() => void search(sample)}>{sample}</button>
        )}</div>
      </form>
      <section className="workspace" aria-labelledby="results">
        <div className="workspace-heading"><h2 id="results">Search results</h2>
          {outcome.kind === 'ready' && <span className="count">{posts.length} {posts.length === 1 ? 'post' : 'posts'}</span>}
        </div>
        <div role="status" className={posts.length ? 'sr-only' : 'notice'}>
          {outcome.kind === 'idle' && (live ? 'Enter a hashtag to find public posts for review.' : 'Try “first home” to open a sample post and review its draft.')}
          {outcome.kind === 'invalid' && 'Correct the search above to see results.'}
          {busy && (live ? 'Searching Mastodon…' : 'Searching sample posts…')}
          {outcome.kind === 'limited' && 'Mastodon rate limit reached. Try again later.'}
          {outcome.kind === 'error' && (live ? 'Live search is unavailable. Try again later.' : 'Search failed. Check that the local API is running and try again.')}
          {outcome.kind === 'ready' && (outcome.posts.length
            ? `${outcome.posts.length} ${outcome.posts.length === 1 ? 'match' : 'matches'} for “${outcome.query}”`
            : `No matches for “${outcome.query}”. Try another term.`)}
        </div>
        {selected && <div className="inbox">
          <ul className="result-list" aria-label="Matching posts">
            {posts.map(post => <li key={post.id}>
              <button className="result" id={'result-' + post.id} aria-current={selected.id === post.id}
                aria-controls="review-pane" onClick={() => {
                  setSelectedId(post.id)
                  pane.current?.focus()
                }}>
                <span className="source">{post.source}</span>
                <span className="excerpt">{post.text}</span>
                <ReviewBadge status={reviewStatus(post, reviews[post.id])} />
              </button>
            </li>)}
          </ul>
          <section className="pane" id="review-pane" aria-label="Selected post review" ref={pane} tabIndex={-1}>
            <button className="back" onClick={() => document.getElementById('result-' + selected.id)?.focus()}>Back to results</button>
            <ReviewCard key={selected.id} post={selected} review={reviews[selected.id]}
              onChange={review => setReviews(previous => ({ ...previous, [selected.id]: review }))} />
          </section>
        </div>}
        <p className="footnote">Drafts and review decisions reset on refresh.</p>
      </section>
    </main>
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
