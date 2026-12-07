import { useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ReviewCard, type Post, type Review } from './ReviewCard'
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
      setOutcome({ kind: 'ready', query: value.trim(), posts })
    } catch {
      setOutcome({ kind: 'error' })
    }
  }

  return <>
    <header><div className="bar">
      <span className="brand"><span className="mark" aria-hidden="true">≋</span> AMANET</span>
      <span className="mode">{live ? 'Live (Mastodon)' : 'Demo Mode'}</span>
    </div></header>
    <main>
      <h1>Discover conversations</h1>
      <p className="intro">{live ? 'Explore public posts from the mastodon.social hashtag timeline. Full-text search is unavailable in this mode.' : 'Explore fictional posts by keyword or hashtag. All posts are sample data. Nothing is fetched from social media.'}</p>
      <form onSubmit={event => { event.preventDefault(); void search(query) }}>
        <div className="controls"><label htmlFor="source">Search source</label>
          <select id="source" disabled={busy} value={live ? 'live' : 'demo'} onChange={event => {
            setLive(event.target.value === 'live')
            setQuery('')
            setOutcome({ kind: 'idle' })
          }}>
            <option value="demo">Demo Mode</option><option value="live">Live (Mastodon)</option>
          </select>
        </div>
        <label htmlFor="query">{live ? 'Hashtag' : 'Keywords or hashtags'}</label>
        <p id="hint">{live ? 'Start with # and use 1–64 letters (A–Z), digits or underscores.' : 'Separate multiple terms with commas.'}</p>
        <div className="controls">
          <input id="query" ref={field} value={query} onChange={event => {
            setQuery(event.target.value)
            if (outcome.kind === 'invalid') setOutcome({ kind: 'idle' })
          }} aria-describedby={outcome.kind === 'invalid' ? 'hint validation' : 'hint'}
            aria-invalid={outcome.kind === 'invalid'} placeholder={live ? '#gardening' : 'e.g. first home, #newbusiness'} type="search" />
          <button className="submit" disabled={busy}>{busy ? 'Searching…' : 'Search'}</button>
        </div>
        {outcome.kind === 'invalid' && <p id="validation" role="alert">{live ? 'Enter one hashtag, for example #gardening.' : 'Enter at least one keyword or hashtag.'}</p>}
        <div className="examples"><span>Try a search</span>{(live ? ['#gardening'] : ['first home', '#newbusiness']).map(sample =>
          <button type="button" key={sample} disabled={busy} onClick={() => void search(sample)}>{sample}</button>
        )}</div>
      </form>
      <section aria-labelledby="results"><h2 id="results">Search results</h2>
        <p>Approval does not send anything. Edits and review decisions reset on refresh.</p>
        <div role="status">
          {outcome.kind === 'idle' && (live ? 'Enter a hashtag to search Mastodon.' : 'Enter a search to explore the sample posts.')}
          {busy && (live ? 'Searching Mastodon…' : 'Searching sample posts…')}
          {outcome.kind === 'limited' && 'Mastodon rate limit reached. Try again later.'}
          {outcome.kind === 'error' && (live ? 'Live search is unavailable. Try again later.' : 'Search failed. Check that the local API is running and try again.')}
          {outcome.kind === 'ready' && (outcome.posts.length
            ? `${outcome.posts.length} ${outcome.posts.length === 1 ? 'match' : 'matches'} for “${outcome.query}”`
            : `No matches for “${outcome.query}”. Try another term.`)}
        </div>
        {outcome.kind === 'ready' && outcome.posts.map(post =>
          <ReviewCard key={post.id} post={post} review={reviews[post.id]}
            onChange={review => setReviews(previous => ({ ...previous, [post.id]: review }))} />
        )}
      </section>
    </main>
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
