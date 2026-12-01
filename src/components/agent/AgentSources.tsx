import type { SourceUrlUIPart } from 'ai';
import { ArrowRightIcon, BookOpenIcon } from 'lucide-react';

export function AgentSources({ sources }: { sources: SourceUrlUIPart[] }) {
  if (sources.length === 0) return null;
  return (
    <div className="agent-sources">
      <p className="agent-sources-label" aria-hidden="true">
        <BookOpenIcon size={16} />
        Sources
      </p>
      <ul aria-label="Sources" role="list">
        {sources.map((source) => (
          <li key={source.url}>
            <a href={source.url} className="agent-source">
              <span>{source.title ?? source.url}</span>
              <ArrowRightIcon size={16} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
