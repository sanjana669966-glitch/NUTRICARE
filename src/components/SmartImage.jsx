import { useEffect, useState } from 'react';
import { cn } from '../utils/helpers';

/** Adds small/medium/large Unsplash variants so phones do not download desktop-sized photos. */
function responsiveSrcSet(url) {
  if (!url || !url.includes('images.unsplash.com')) return undefined;
  try {
    const base = new URL(url);
    base.searchParams.set('auto', 'format');
    base.searchParams.set('fit', 'crop');
    base.searchParams.set('q', '75');
    return [480, 800, 1200]
      .map((width) => {
        const next = new URL(base);
        next.searchParams.set('w', String(width));
        return `${next.toString()} ${width}w`;
      })
      .join(', ');
  } catch {
    return undefined;
  }
}

/** Image with a guaranteed local fallback — no broken image links, ever. */
export default function SmartImage({
  src,
  fallback,
  alt,
  className,
  imgClassName,
  priority = false,
  sizes = '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw',
}) {
  const [current, setCurrent] = useState(src || fallback);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setCurrent(src || fallback);
    setFailed(false);
  }, [src, fallback]);

  const srcSet = responsiveSrcSet(current);

  return (
    <div className={cn('min-w-0 overflow-hidden bg-brand-50', className)}>
      <img
        src={current}
        srcSet={srcSet}
        sizes={srcSet ? sizes : undefined}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        fetchpriority={priority ? 'high' : undefined}
        decoding="async"
        onError={() => {
          if (!failed && fallback && current !== fallback) {
            setFailed(true);
            setCurrent(fallback);
          }
        }}
        className={cn('h-full w-full object-cover', imgClassName)}
      />
    </div>
  );
}
