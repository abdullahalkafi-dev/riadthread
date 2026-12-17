import { Dock } from '@/components/site/Dock';
import { Footer } from '@/components/site/Footer';
import { Header } from '@/components/site/Header';
import { LazyPanels } from '@/components/site/LazyPanels';
import { MenuDrawer } from '@/components/site/MenuDrawer';
import { toNavCategory, toNavCollections, mainLinks } from '@/components/site/nav';
import { Overlay } from '@/components/site/Overlay';
import { Toast } from '@/components/site/Toast';
import { TopBar, type TickerMessage } from '@/components/site/TopBar';
import { TurnstileProvider } from '@/features/enquiry/Turnstile';
import { minimumMessage, TOP_BAR_MESSAGES } from '@/features/home/content';
import { ConsentBanner } from '@/features/tracking/ConsentBanner';
import { GoogleAnalytics } from '@/features/tracking/GoogleAnalytics';
import { MetaPixel } from '@/features/tracking/MetaPixel';
import { Tracker } from '@/features/tracking/Tracker';
import { serverEnv } from '@/lib/env';
import { getCategories, getCollections, getSite } from '@/lib/site-data';
import { SiteProviders } from '@/store/site/SiteProviders';
import '@/styles/site.css';

/** The public site's frame: notice bar, header, footer and the panels every page shares. */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [site, categories, collections] = await Promise.all([getSite(), getCategories(), getCollections()]);
  const { settings, layout, blocks } = site;
  // A cached settings payload from before the weight minimum existed has no minimumOrder.
  const orderRules = settings.minimumOrder ?? { kg: 0, showPieceWeight: false };

  const navCategories = categories.filter((c) => c.isActive && c.publishedCount > 0).map(toNavCategory);
  const navCollections = toNavCollections(collections);
  const links = mainLinks(layout);

  const announcement = blocks.announcement;
  const messages: TickerMessage[] = [
    ...(announcement?.enabled && announcement.message ? [{ text: announcement.message, ...(announcement.href ? { href: announcement.href } : {}) }] : []),
    { text: minimumMessage(orderRules.kg) },
    ...TOP_BAR_MESSAGES.map((text) => ({ text })),
  ];

  return (
    <SiteProviders orderRules={orderRules}>
    <TurnstileProvider siteKey={serverEnv.turnstileSiteKey}>
      <a
        href="#main"
        className="sr-only z-[110] rounded-full bg-ink px-4 py-2 text-sand-50 focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>

      <TopBar messages={messages} settings={settings} />
      <Header links={links} categories={navCategories} collections={navCollections} settings={settings} />
      <main id="main">{children}</main>
      <Footer settings={settings} layout={layout} categories={navCategories} collections={navCollections} />

      <Overlay />
      <Dock settings={settings} />
      <Toast />
      <MenuDrawer links={links} categories={navCategories} collections={navCollections} settings={settings} />
      <LazyPanels suggestions={navCategories.slice(0, 4).map((c) => c.name)} />
      <ConsentBanner ads={serverEnv.metaPixelId !== ''} />
      <GoogleAnalytics id={serverEnv.gaId} />
      <MetaPixel id={serverEnv.metaPixelId} />
      <Tracker />
    </TurnstileProvider>
    </SiteProviders>
  );
}
