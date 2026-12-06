import { useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ReviewCard, type Post, type Review } from './ReviewCard'
import './style.css'

type Outcome =
  | { kind: 'idle' | 'loading' | 'invalid' | 'error' }
  | { kind: 'ready'; query: string; posts: Post[] }

function App() {
  const [query, setQuery] = useState('')
  const [outcome, setOutcome] = useState<Outcome>({ kind: 'idle' })
  const [reviews, setReviews] = useState<Record<string, Review>>({})
  const field = useRef<HTMLInputElement>(null)
  const busy = outcome.kind === 'loading'

  async function search(value: string) {
    setQuery(value)
    if (!value.split(',').some(term => term.trim())) {
      setOutcome({ kind: 'invalid' })
      field.current?.focus()
      return
    }
    setOutcome({ kind: 'loading' })
    try {
      const response = await fetch('/api/search?' + new URLSearchParams({ q: value }))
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
      <span className="mode">Demo Mode</span>
    </div></header>
    <main>
      <h1>Discover conversations</h1>
      <p className="intro">Explore fictional posts by keyword or hashtag. All posts are sample data. Nothing is fetched from social media.</p>
      <form onSubmit={event => { event.preventDefault(); void search(query) }}>
        <label htmlFor="query">Keywords or hashtags</label>
        <p id="hint">Separate multiple terms with commas.</p>
        <div className="controls">
          <input id="query" ref={field} value={query} onChange={event => {
            setQuery(event.target.value)
            if (outcome.kind === 'invalid') setOutcome({ kind: 'idle' })
          }} aria-describedby={outcome.kind === 'invalid' ? 'hint validation' : 'hint'}
            aria-invalid={outcome.kind === 'invalid'} placeholder="e.g. first home, #newbusiness" type="search" />
          <button className="submit" disabled={busy}>{busy ? 'Searching…' : 'Search'}</button>
        </div>
        {outcome.kind === 'invalid' && <p id="validation" role="alert">Enter at least one keyword or hashtag.</p>}
        <div className="examples"><span>Try a search</span>{['first home', '#newbusiness'].map(sample =>
          <button type="button" key={sample} disabled={busy} onClick={() => void search(sample)}>{sample}</button>
        )}</div>
      </form>
      <section aria-labelledby="results"><h2 id="results">Search results</h2>
        <p>Approval does not send anything. Edits and review decisions reset on refresh.</p>
        <div role="status">
          {outcome.kind === 'idle' && 'Enter a search to explore the sample posts.'}
          {busy && 'Searching sample posts…'}
          {outcome.kind === 'error' && 'Search failed. Check that the local API is running and try again.'}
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
