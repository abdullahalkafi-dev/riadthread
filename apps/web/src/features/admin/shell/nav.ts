import type { IconName } from '@/components/admin';

export interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  /** Overview must match exactly, otherwise it would be highlighted on every page. */
  exact?: boolean;
  /** Shows the number of new enquiries next to the label. */
  showNewCount?: boolean;
  /** Shows how many photos are not attached to anything yet. */
  showUnusedMediaCount?: boolean;
}

export interface NavGroup {
  heading?: string;
  items: NavItem[];
}

export const NAV: NavGroup[] = [
  {
    items: [
      { href: '/admin/enquiries', label: 'Enquiries', icon: 'inbox', showNewCount: true },
      { href: '/admin/products', label: 'Products', icon: 'shirt' },
      { href: '/admin/content', label: 'Website pages', icon: 'file' },
      { href: '/admin/settings', label: 'Settings', icon: 'sliders' },
      { href: '/admin/account', label: 'My account', icon: 'users' },
    ],
  },
  {
    heading: 'More tools',
    items: [
      { href: '/admin/media', label: 'Photo library', icon: 'img', showUnusedMediaCount: true },
      { href: '/admin/categories', label: 'Categories', icon: 'layers' },
      { href: '/admin/collections', label: 'Collections', icon: 'box' },
      { href: '/admin/overview', label: 'Visitor summary', icon: 'home', exact: true },
    ],
  },
];

export const isActive = (item: NavItem, pathname: string) =>
  item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
