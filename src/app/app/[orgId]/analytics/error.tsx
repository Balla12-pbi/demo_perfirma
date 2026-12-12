'use client'
// When Analytics & Strategy fails, say what happened instead of a blank page, with the
// reference the server logged, and a way to try again.
export default function AnalyticsError ({ error, reset }: { error: Error & { digest?: string }, reset: () => void }) {
  return <div className="stack" style={{ maxWidth: 720 }}>
    <h1>Analytics &amp; Strategy could not open</h1>
    <div className="notice bad">{error.message && !/server components render/i.test(error.message) ? error.message : 'Something went wrong on the server while building this page.'}</div>
    {error.digest && <p className="small muted" style={{ margin: 0 }}>Reference: <code>{error.digest}</code>. It is in the server log with the full detail.</p>}
    <div className="row"><button className="btn primary" onClick={reset}>Try again</button></div>
  </div>
}
