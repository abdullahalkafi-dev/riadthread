import type { Metadata } from 'next';
import { Fragment, type ReactNode } from 'react';
import { BrandFilm } from '@/features/home/sections/BrandFilm';
import { Craft } from '@/features/home/sections/Craft';
import { EnquirySection } from '@/features/home/sections/EnquirySection';
import { Faq } from '@/features/home/sections/Faq';
import { Heritage } from '@/features/home/sections/Heritage';
import { HeroBanner, type HeroBannerView } from '@/features/home/sections/HeroBanner';
import { LineSheetBand } from '@/features/home/sections/LineSheetBand';
import { Lookbook } from '@/features/home/sections/Lookbook';
import { RamadanBand } from '@/features/home/sections/RamadanBand';
import { ShopByCategory } from '@/features/home/sections/ShopByCategory';
import { Showcase } from '@/features/home/sections/Showcase';
import { Steps } from '@/features/home/sections/Steps';
import { Story } from '@/features/home/sections/Story';
import { Supply } from '@/features/home/sections/Supply';
import { TrustBar } from '@/features/home/sections/TrustBar';
import { serverEnv } from '@/lib/env';
import { getCategories, getCollections, getProducts, getSite } from '@/lib/site-data';
import type { Media, SitePayload } from '@/types/api';

export async function generateMetadata(): Promise<Metadata> {
  const { settings } = await getSite();
  const title = `${settings.business.name} | Moroccan wholesale for UK retailers`;
  const description =
    'Traditional Moroccan menswear, wholesale. Djellabas, gandoras and jabadors made in Morocco for shops and online sellers in the UK: bulk orders, UK stock, 48h dispatch.';
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: '/' },
    openGraph: { title, description, url: '/', type: 'website', images: ['/brand/og-image.jpg'] },
    twitter: { card: 'summary_large_image', title, description, images: ['/brand/og-image.jpg'] },
  };
}

const DEFAULT_SLIDE = {
  title: 'Traditional Moroccan menswear, wholesale.',
  subtitle: 'Djellabas, gandoras and jabadors made in Morocco, held in UK stock and dispatched within 48 hours.',
};

/** The banner shows the first hero slide from the dashboard. */
function heroBanner(site: SitePayload): HeroBannerView {
  const slide = site.blocks.hero?.slides[0] ?? { ...DEFAULT_SLIDE, mediaId: null, focusX: 50, focusY: 50, cta: undefined };
  return {
    title: slide.title || DEFAULT_SLIDE.title,
    subtitle: slide.subtitle,
    image: slide.mediaId ? (site.media[slide.mediaId] ?? null) : null,
    focusX: slide.focusX ?? 50,
    focusY: slide.focusY ?? 50,
    href: slide.cta?.href || '/collections',
    ctaText: slide.cta?.text || 'Browse the collection',
  };
}

/** Organization and WebSite structured data, so search engines can show the brand and a search box. */
function structuredData(site: SitePayload) {
  const { business, social } = site.settings;
  const url = serverEnv.siteUrl;
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: business.name,
      url,
      logo: `${url}/brand/logo.png`,
      ...(business.email ? { email: business.email } : {}),
      ...(business.phone ? { telephone: business.phone } : {}),
      sameAs: [social.instagram, social.facebook, social.tiktok].filter(Boolean),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: business.name,
      url,
      potentialAction: { '@type': 'SearchAction', target: `${url}/collections?q={search_term_string}`, 'query-input': 'required name=search_term_string' },
    },
  ];
}

export default async function HomePage() {
  const [site, categories, collections, catalogue] = await Promise.all([
    getSite(),
    getCategories(),
    getCollections(),
    getProducts({ sort: 'order', limit: 24 }),
  ]);
  const { blocks, media, settings, layout } = site;
  const mediaById = (id: string | null | undefined): Media | null => (id ? (media[id] ?? null) : null);

  const homeCategories = categories.filter((c) => c.isActive && c.showOnHome);
  const sections: Record<string, ReactNode> = {
    hero: <HeroBanner {...heroBanner(site)} />,
    trust: blocks.trust && <TrustBar items={blocks.trust.items} />,
    shopByCategory: (
      <ShopByCategory
        categories={homeCategories.length > 0 ? homeCategories : categories.filter((c) => c.isActive)}
        total={catalogue.total}
        minimumKg={settings.minimumOrder?.kg ?? 0}
        overlap={layout[layout.indexOf('shopByCategory') - 1] === 'hero'}
      />
    ),
    brandFilm: <BrandFilm data={blocks.brandFilm} video={mediaById(blocks.brandFilm?.mediaId)} poster={mediaById(blocks.brandFilm?.posterMediaId)} />,
    story: blocks.story && <Story data={blocks.story} images={blocks.story.items.map((item) => mediaById(item.mediaId))} />,
    showcase: <Showcase products={catalogue.items} total={catalogue.total} collections={collections} />,
    heritage: <Heritage data={blocks.heritage} image={mediaById(blocks.heritage?.mediaId)} ribbon={catalogue.items} />,
    craft: <Craft data={blocks.craft} products={catalogue.items} />,
    lookbook: blocks.lookbook && (
      <Lookbook data={blocks.lookbook} images={blocks.lookbook.mediaIds.map(mediaById).filter((m): m is Media => m !== null)} />
    ),
    steps: blocks.steps && <Steps data={blocks.steps} settings={settings} />,
    supply: blocks.supply && <Supply data={blocks.supply} media={media} />,
    faq: blocks.faq && <Faq data={blocks.faq} settings={settings} />,
    lineSheet: <LineSheetBand />,
    enquiry: <EnquirySection settings={settings} image={mediaById(blocks.enquiry?.mediaId)} />,
  };

  // The Ramadan band sits under the category cards, or under the banner when those are hidden.
  const ramadanAfter = layout.includes('shopByCategory') ? 'shopByCategory' : 'hero';

  return (
    <>
      {structuredData(site).map((data, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />
      ))}
      {layout.map((key) => (
        <Fragment key={key}>
          {sections[key]}
          {key === ramadanAfter && blocks.ramadan && <RamadanBand data={blocks.ramadan} />}
        </Fragment>
      ))}
    </>
  );
}
