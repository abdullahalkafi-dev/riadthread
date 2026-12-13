import { BoxIcon, HeartIcon, ShopIcon, StarIcon, TruckIcon } from '@/components/site/icons';
import type { BlockData } from '@/types/api';

const ICONS = [TruckIcon, BoxIcon, StarIcon, ShopIcon, HeartIcon];

/** Strip of short facts: two across on phones, one row on large screens. */
export function TrustBar({ items }: { items: BlockData<'trust'>['items'] }) {
  if (items.length === 0) return null;
  return (
    <section aria-label="Why retailers choose us" className="border-y border-sand-300 bg-sand-100">
      <ul className="mx-auto grid max-w-[1400px] grid-cols-2 gap-x-4 px-4 sm:px-6 lg:flex lg:px-10">
        {items.map((item, i) => {
          const Icon = ICONS[i % ICONS.length]!;
          return (
            <li key={item.title} className="flex items-center gap-3 py-5 lg:flex-1 lg:border-l lg:border-sand-300 lg:px-6 lg:first:border-0 lg:first:pl-0">
              <span className="grid h-9 w-9 shrink-0 place-items-center text-terracotta-600">
                <Icon size={22} />
              </span>
              <span>
                <span className="block text-[15px] font-semibold leading-snug">{item.title}</span>
                {item.text && <span className="block text-[13.5px] leading-snug text-ink-soft">{item.text}</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
