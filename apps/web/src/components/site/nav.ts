import { withoutBlur } from '@/lib/light';
import type { Media, Taxonomy } from '@/types/api';

export interface NavLink {
  label: string;
  href: string;
}

/** What the header, menu drawer and footer need to know about a category. */
export interface NavCategory {
  slug: string;
  name: string;
  image: Media | null;
}

export const toNavCategory = (c: Taxonomy): NavCategory => ({ slug: c.slug, name: c.name, image: c.image && withoutBlur(c.image) });

/** Names the menus already provide themselves, so a collection with the same name must not be listed twice. */
const BUILT_IN_NAMES = ["new arrivals", "all styles", "all", "home"];

/** Collections worth a menu link: switched on, holding published styles, and not repeating a built-in entry. */
export const toNavCollections = (list: Taxonomy[]): Pick<Taxonomy, "slug" | "name">[] =>
  list
    .filter((c) => c.isActive && c.publishedCount > 0 && !BUILT_IN_NAMES.includes(c.name.trim().toLowerCase()))
    .map(({ slug, name }) => ({ slug, name }));

/** Keeps the first entry of each label, so no menu ever shows the same title twice. */
export function uniqueByLabel<T extends { label: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((i) => {
    const key = i.label.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export const categoryHref = (slug: string) => `/category/${encodeURIComponent(slug)}`;
export const collectionHref = (slug: string) => `/collections/${encodeURIComponent(slug)}`;

/**
 * Header links. Anchors to home sections are only offered while that section
 * is switched on in the dashboard, so no link ever points at nothing.
 */
export function mainLinks(layout: string[]): NavLink[] {
  const links: NavLink[] = [{ label: 'Home', href: '/' }];
  if (layout.includes('lookbook')) links.push({ label: 'Lookbook', href: '/#lookbook' });
  if (layout.includes('steps')) links.push({ label: 'How it works', href: '/#process' });
  links.push({ label: 'About', href: '/about' }, { label: 'Contact', href: '/contact' });
  return links;
}
