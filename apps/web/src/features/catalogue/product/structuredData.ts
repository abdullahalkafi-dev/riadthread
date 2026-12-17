import type { ProductDetail } from '@/types/api';

/** Absolute address for a path or already-absolute URL. */
const absolute = (siteUrl: string, value: string) => (/^https?:/.test(value) ? value : `${siteUrl}${value}`);

/** Stock as search engines name it: out of stock or pre-order only when every colour is. */
function availability(colours: ProductDetail['colours']) {
  const all = (status: string) => colours.length > 0 && colours.every((c) => c.stock === status);
  return `https://schema.org/${all('Out of stock') ? 'OutOfStock' : all('Pre-order') ? 'PreOrder' : 'InStock'}`;
}

/** schema.org Product data for search engines. The price is left out until one is entered. */
export function productJsonLd(product: ProductDetail, siteUrl: string, brand: string) {
  const images = product.media.filter((m) => m.media.type === 'image' && m.media.url).map((m) => absolute(siteUrl, m.media.url!));
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    sku: product.code,
    description: product.seo.description || product.summary,
    url: `${siteUrl}${product.seo.canonicalPath}`,
    brand: { '@type': 'Brand', name: brand },
    ...(images.length ? { image: images } : {}),
    ...(product.wholesale.price > 0 ? { offers: { '@type': 'Offer', priceCurrency: 'GBP', price: product.wholesale.price.toFixed(2), availability: availability(product.colours), url: `${siteUrl}${product.seo.canonicalPath}` } } : {}),
    ...(product.category ? { category: product.category.name } : {}),
    ...(product.specs.fabric ? { material: product.specs.fabric } : {}),
    ...(product.colours.length ? { color: product.colours.map((c) => c.name).join(', ') } : {}),
  };
}

function breadcrumbs(siteUrl: string, rest: Array<{ name: string; url: string }>) {
  const trail = [{ name: 'Home', url: siteUrl }, { name: 'Collection', url: `${siteUrl}/collections` }, ...rest];
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, item: t.url })),
  };
}

export function breadcrumbJsonLd(product: ProductDetail, siteUrl: string) {
  return breadcrumbs(siteUrl, [
    ...(product.category ? [{ name: product.category.name, url: `${siteUrl}/category/${product.category.slug}` }] : []),
    { name: product.name, url: `${siteUrl}${product.seo.canonicalPath}` },
  ]);
}

export function categoryBreadcrumbJsonLd(category: { name: string; slug: string }, siteUrl: string) {
  return breadcrumbs(siteUrl, [{ name: category.name, url: `${siteUrl}/category/${category.slug}` }]);
}

/** Safe to place inside a <script> tag: "<" can never close it early. */
export const jsonLdString = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c');
