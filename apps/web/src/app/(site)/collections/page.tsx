import type { Metadata } from 'next';
import { CataloguePage } from '@/features/catalogue/CataloguePage';
import { activeFilterCount, parseProductArgs } from '@/features/catalogue/query';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const args = parseProductArgs(await searchParams);
  // Every filtered or paged view points back to the main page, and stays out of search results.
  const filtered = activeFilterCount(args) > 0 || args.q !== '' || args.page > 1 || args.sort !== 'order';
  return {
    title: 'Wholesale Moroccan Clothing UK',
    description:
      'Browse the Riad Threads wholesale range: djellabas, gandoras (thobes) and jabadors made in Morocco, for UK retailers. Trade prices shown per piece.',
    // A category on its own is a page of its own (/category/djellabas).
    alternates: { canonical: args.category && !args.collection && activeFilterCount(args) === 1 && args.page === 1 && args.q === '' ? `/category/${args.category}` : '/collections' },
    ...(filtered ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function CollectionsPage({ searchParams }: { searchParams: SearchParams }) {
  return <CataloguePage args={parseProductArgs(await searchParams)} />;
}
