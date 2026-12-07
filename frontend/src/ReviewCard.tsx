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

export function ReviewCard({ post, review, onChange }: Props) {
  const { suggestion } = post
  const draft = review?.draft ?? suggestion.draft ?? ''
  const status = review?.status ?? suggestion.status
  const pending = draft.trim() || suggestion.draft ? 'Pending review' : 'Needs manual review'
  const fieldId = 'draft-' + post.id

  return <article className="review-card">
    <div>
      <h3>{post.source}</h3>
      <p>{post.text}</p>
      {post.url && <p><a href={post.url} target="_blank" rel="noopener noreferrer">Original post</a>
        {post.timestamp && <> · <time dateTime={post.timestamp}>{new Date(post.timestamp).toLocaleString()}</time></>}</p>}
      <div className="terms">Matched terms {post.matched_terms.map(term => <span key={term}>{term}</span>)}</div>
    </div>
    {suggestion.status === 'Do not contact'
      ? <div><strong>Do not contact</strong><p>{suggestion.reason}</p></div>
      : <div>
          <label htmlFor={fieldId}>Reply draft</label>
          <div role="status">{status}</div>
          {status === 'Needs manual review' && <p>{suggestion.reason}</p>}
          <textarea id={fieldId} rows={4} value={draft} readOnly={status === 'Rejected'}
            onChange={event => {
              const value = event.target.value
              onChange({ draft: value, status: value.trim() || suggestion.draft ? 'Pending review' : 'Needs manual review' })
            }} />
          <div className="actions">
            {status === 'Approved' || status === 'Rejected'
              ? <button onClick={() => onChange({ draft, status: pending })}>Reopen for review</button>
              : <button disabled={!draft.trim()} onClick={() => onChange({ draft, status: 'Approved' })}>Approve</button>}
            {status !== 'Rejected' && <button onClick={() => onChange({ draft, status: 'Rejected' })}>Reject</button>}
          </div>
        </div>}
  </article>
}
