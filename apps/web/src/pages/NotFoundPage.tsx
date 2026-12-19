import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <div className="py-20 text-center">
      <h1 className="text-4xl">Page not found</h1>
      <p className="mt-2 text-muted">That page has wandered off the manuscript.</p>
      <Link to="/" className="btn-primary mt-6">
        Back to today
      </Link>
    </div>
  );
}
