import { cn } from '@/lib/cn';

/** Says whether a product image is a real photo or an enhanced one. */
export function ImageOrigin({ isEnhanced, short = false, className }: { isEnhanced: boolean; short?: boolean; className?: string }) {
  return (
    <span className={cn('pointer-events-none whitespace-nowrap rounded-full bg-sand-50/90 px-3 py-1.5 text-xs text-ink-soft backdrop-blur', className)}>
      {isEnhanced ? (short ? 'AI enhanced' : 'AI enhanced image') : 'Real photo'}
    </span>
  );
}
