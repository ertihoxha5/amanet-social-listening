type Suggestion = {
  status: 'Pending review' | 'Needs manual review' | 'Do not contact'
  draft: string | null
  reason: string | null
}

export type Post = {
  id: string
  source: string
  text: string
  matched_terms: string[]
  suggestion: Suggestion
  url?: string
  timestamp?: string | null
}

export type Review = {
  draft: string
  status: 'Pending review' | 'Needs manual review' | 'Approved' | 'Rejected'
}

type Props = { post: Post; review?: Review; onChange: (review: Review) => void }

type Status = Review['status'] | Suggestion['status']

export function reviewStatus(post: Post, review?: Review): Status {
  if (post.suggestion.status === 'Do not contact') return 'Do not contact'
  return review?.status ?? post.suggestion.status
}

export function ReviewBadge({ status }: { status: Status }) {
  return <span className="badge" data-status={status}>{status}</span>
}

export function ReviewCard({ post, review, onChange }: Props) {
  const { suggestion } = post
  const draft = review?.draft ?? suggestion.draft ?? ''
  const status = reviewStatus(post, review)
  const pending = draft.trim() || suggestion.draft ? 'Pending review' : 'Needs manual review'
  const fieldId = 'draft-' + post.id

  return <article className="review-card">
    <section className="original">
      <h3>Original post</h3>
      <p className="source">{post.source}</p>
      <p className="post-text">{post.text}</p>
      {post.url && <p><a href={post.url} target="_blank" rel="noopener noreferrer">Original post</a>
        {post.timestamp && <> · <time dateTime={post.timestamp}>{new Date(post.timestamp).toLocaleString()}</time></>}</p>}
      <div className="terms">Matched terms {post.matched_terms.map(term => <span key={term}>{term}</span>)}</div>
    </section>
    {suggestion.status === 'Do not contact'
      ? <section className="draft"><ReviewBadge status="Do not contact" /><p>{suggestion.reason}</p></section>
      : <section className="draft">
          <div className="draft-heading"><h3><label htmlFor={fieldId}>Reply draft</label></h3>
          <div role="status"><ReviewBadge status={status} /></div></div>
          {status === 'Needs manual review' && <p>{suggestion.reason}</p>}
          <textarea id={fieldId} rows={4} value={draft} readOnly={status === 'Rejected'}
            onChange={event => {
              const value = event.target.value
              onChange({ draft: value, status: value.trim() || suggestion.draft ? 'Pending review' : 'Needs manual review' })
            }} />
          <div className="actions">
            {status === 'Approved' || status === 'Rejected'
              ? <button onClick={() => onChange({ draft, status: pending })}>Reopen for review</button>
              : <button className="primary" disabled={!draft.trim()} onClick={() => onChange({ draft, status: 'Approved' })}>Approve</button>}
            {status !== 'Rejected' && <button onClick={() => onChange({ draft, status: 'Rejected' })}>Reject</button>}
          </div>
        </section>}
  </article>
}
