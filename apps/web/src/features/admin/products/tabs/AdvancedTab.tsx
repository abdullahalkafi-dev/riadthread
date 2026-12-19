'use client';

import { BADGES } from '@riad/shared';
import { Callout, Card, CardBody, CardHeader, Field, Input, Select } from '@/components/admin';
import { NumberInput } from '@/components/admin/forms/NumberInput';
import { useListTaxonomyQuery } from '@/store/admin/taxonomyApi';
import { InfoBoxesCard, MoreSpecsCard } from './DescriptionTab';
import { SeoTab } from './SeoTab';
import type { TabProps } from './types';
import { WholesaleTab } from './WholesaleTab';

interface AdvancedTabProps extends TabProps {
  /** True for an already saved product: its page address is no longer filled from the name. */
  saved: boolean;
  productId?: string | undefined;
}

/** Everything that is rarely needed. Safe to ignore for a normal product. */
export function AdvancedTab(props: AdvancedTabProps) {
  const { draft, update, errors, saved, productId } = props;
  const collections = useListTaxonomyQuery('collections');

  return (
    <div className="space-y-4">
      <Callout>Most products never need anything on this page. Price, weight, photos and colours are on the other tabs.</Callout>

      <Card>
        <CardHeader title="Address and labels" />
        <CardBody className="space-y-4">
          <div className="grid gap-3.5 md:grid-cols-2">
            <Field
              label="Page address (slug)"
              htmlFor="p-slug"
              error={errors.slug}
              hint={saved ? 'Renaming keeps this address. Change it only if you must: links already shared will stop working.' : 'Leave empty to create it from the name.'}
            >
              <Input id="p-slug" value={draft.slug} onChange={(e) => update({ slug: e.target.value.toLowerCase() })} placeholder="jellaba-extra-mlifa" invalid={!!errors.slug} />
            </Field>
            <Field label="Product code" htmlFor="p-code" hint="Your own reference. Filled in automatically if left empty." error={errors.code}>
              <Input id="p-code" value={draft.code} onChange={(e) => update({ code: e.target.value })} placeholder="RT-JL-01" invalid={!!errors.code} />
            </Field>
            <Field label="Arabic name" htmlFor="p-name-ar" hint="Optional. Shown under the product name." error={errors.nameAr}>
              <Input id="p-name-ar" dir="rtl" lang="ar" value={draft.nameAr} onChange={(e) => update({ nameAr: e.target.value })} invalid={!!errors.nameAr} />
            </Field>
            <Field label="Collection" htmlFor="p-col" hint="Groups styles into the collection tabs on the website." error={errors.collectionId}>
              <Select id="p-col" value={draft.collectionId} onChange={(e) => update({ collectionId: e.target.value })}>
                <option value="">Choose a collection…</option>
                {collections.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Badge on photo" htmlFor="p-badge" hint="A small label on the card and the gallery.">
              <Select id="p-badge" value={draft.badge} onChange={(e) => update({ badge: e.target.value })}>
                {BADGES.map((b) => (
                  <option key={b} value={b}>
                    {b === '' ? 'None' : b}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Display order" htmlFor="p-order" hint="Lower numbers appear first." error={errors.order}>
              <NumberInput id="p-order" value={draft.order} max={100000} onChange={(order) => update({ order })} />
            </Field>
          </div>
        </CardBody>
      </Card>

      <MoreSpecsCard {...props} />
      <InfoBoxesCard {...props} />
      <WholesaleTab {...props} />
      <SeoTab {...props} productId={productId} />
    </div>
  );
}
