import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CataloguePage } from '@/features/catalogue/CataloguePage';
import { categoryBreadcrumbJsonLd, jsonLdString } from '@/features/catalogue/product/structuredData';
import { activeFilterCount, parseProductArgs } from '@/features/catalogue/query';
import { serverEnv } from '@/lib/env';
import { getCategories } from '@/lib/site-data';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
type Params = Promise<{ slug: string }>;

/** What a category page says in search results until a description is written in the dashboard. */
export const categoryDescription = (name: string) =>
  `Wholesale ${name.toLowerCase()} from Riad Threads: made in Morocco, held in UK stock and dispatched within 48 hours. Mix and match, see our trade price per piece.`;

async function findCategory(slug: string) {
  return (await getCategories()).find((c) => c.slug === slug && c.isActive);
}

export async function generateMetadata({ params, searchParams }: { params: Params; searchParams: SearchParams }): Promise<Metadata> {
  const { slug } = await params;
  const category = await findCategory(slug);
  if (!category) return { title: 'Category not found', robots: { index: false } };
  const args = parseProductArgs(await searchParams);
  const filtered = activeFilterCount(args) > 0 || args.q !== '' || args.page > 1 || args.sort !== 'order';
  const title = `Wholesale ${category.name} UK`;
  const description = category.description || categoryDescription(category.name);
  const image = category.image?.url ?? '/brand/og-image.jpg';
  return {
    title,
    description,
    alternates: { canonical: `/category/${slug}` },
    openGraph: { title, description, url: `/category/${slug}`, images: [image] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
    ...(filtered ? { robots: { index: false, follow: true } } : {}),
  };
}

/** One page per category (djellabas, gandoras ...), so each can be found in search on its own. */
export default async function CategoryPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const { slug } = await params;
  const category = await findCategory(slug);
  if (!category) notFound();
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(categoryBreadcrumbJsonLd(category, serverEnv.siteUrl)) }} />
      <CataloguePage args={{ ...parseProductArgs(await searchParams), category: slug }} />
    </>
  );
}
