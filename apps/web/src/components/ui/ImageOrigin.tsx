import { cn } from '@/lib/cn';

interface Props {
  isEnhanced: boolean;
  /** Jumps to a real photo of the same item, when there is one. */
  onShowReal?: () => void;
  /** `dark` for captions on a dark background (full-screen view). */
  tone?: 'light' | 'dark';
  className?: string;
}

/** A quiet caption under a product image saying whether it is a real photo or an enhanced one. */
export function ImageOrigin({ isEnhanced, onShowReal, tone = 'light', className }: Props) {
  return (
    <p className={cn('flex flex-wrap items-center gap-x-1.5 text-xs', tone === 'dark' ? 'text-sand-50/70' : 'text-ink-mute', className)}>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
        {isEnhanced ? (
          <path d="M12 3l1.8 4.6L18.5 9l-4.7 1.8L12 15.5l-1.8-4.7L5.5 9l4.7-1.4L12 3zM18.5 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2z" />
        ) : (
          <>
            <path d="M4 8h3l2-2.5h6L17 8h3v11H4z" />
            <circle cx="12" cy="13" r="3.2" />
          </>
        )}
      </svg>
      <span>{isEnhanced ? 'AI-enhanced image' : 'Real photo'}</span>
      {isEnhanced && onShowReal && (
        <>
          <span aria-hidden>·</span>
          <button type="button" onClick={onShowReal} className="underline underline-offset-2 transition-colors hover:text-terracotta-500">
            See the real photo
          </button>
        </>
      )}
    </p>
  );
}
