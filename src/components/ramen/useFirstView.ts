import { useEffect, useState, type RefObject } from 'react';

// Start each renderer on its first appearance, then keep its camera and resources
// across scrolls. A direct link to the standings can skip the bowl entirely.
export function useFirstView(target: RefObject<HTMLElement | null>) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const node = target.current;
    if (!node) return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.at(-1)?.isIntersecting) return;
      observer.disconnect();
      setSeen(true);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [target]);
  return seen;
}
