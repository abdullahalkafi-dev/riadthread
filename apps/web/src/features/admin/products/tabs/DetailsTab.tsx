'use client';

import { Callout, Card, CardBody, CardHeader, Field, Input, Select, Textarea } from '@/components/admin';
import { NumberInput } from '@/components/admin/forms/NumberInput';
import { ToggleRow } from '@/components/admin/forms/ToggleRow';
import { useListTaxonomyQuery } from '@/store/admin/taxonomyApi';
import { DescriptionCard, SpecsCard } from './DescriptionTab';
import type { TabProps } from './types';

/** Everything the owner normally touches: name, price, weight, words. The rest lives on the Advanced tab. */
export function DetailsTab(props: TabProps) {
  const { draft, update, errors } = props;
  const categories = useListTaxonomyQuery('categories');
  const set = (patch: Partial<typeof draft.wholesale>) => update({ wholesale: { ...draft.wholesale, ...patch } });

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader title="This style" />
        <CardBody className="space-y-4">
          {categories.isSuccess && categories.data.length === 0 && <Callout tone="warn">Create a category first (More tools, Categories).</Callout>}
          <div className="grid gap-3.5 md:grid-cols-2">
            <Field label="Product name" htmlFor="p-name" error={errors.name}>
              <Input id="p-name" value={draft.name} onChange={(e) => update({ name: e.target.value })} placeholder="e.g. Jellaba – Extra Mlifa" invalid={!!errors.name} />
            </Field>
            <Field label="Category" htmlFor="p-cat" error={errors.categoryId}>
              <Select id="p-cat" value={draft.categoryId} onChange={(e) => update({ categoryId: e.target.value })}>
                <option value="">Choose a category…</option>
                {categories.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Short summary" htmlFor="p-summary" hint={`One or two lines shown under the name. ${draft.summary.length}/400`} error={errors.summary}>
            <Textarea id="p-summary" value={draft.summary} maxLength={400} className="!min-h-20" onChange={(e) => update({ summary: e.target.value })} />
          </Field>
          <div className="flex flex-wrap gap-x-7 gap-y-3">
            <ToggleRow checked={draft.featured} onChange={(featured) => update({ featured })} label="Show on the home page" />
            <ToggleRow checked={draft.newArrival} onChange={(newArrival) => update({ newArrival })} label="Mark as new arrival" />
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title={
            <>
              Price and weight
              <span className="mt-0.5 block font-sans text-[13px] text-ink-soft">For one piece. Customers add pieces to their list and the site counts the weight towards the minimum order.</span>
            </>
          }
        />
        <CardBody className="grid gap-3.5 md:grid-cols-2">
          <Field label="Price of one piece (£)" htmlFor="w-price" hint="Shown on the website and in the enquiry emails." error={errors['wholesale.price']}>
            <Input id="w-price" type="number" inputMode="decimal" min={0} step="0.01" value={draft.wholesale.price} onChange={(e) => set({ price: Number(e.target.value) || 0 })} invalid={!!errors['wholesale.price']} />
          </Field>
          <Field label="Weight of one piece (grams)" htmlFor="w-weight" hint="For example 815. Needed to count towards the minimum weight." error={errors['wholesale.weightGrams']}>
            <NumberInput id="w-weight" min={0} max={100000} value={draft.wholesale.weightGrams} onChange={(weightGrams) => set({ weightGrams })} />
          </Field>
          {draft.wholesale.weightGrams === 0 && (
            <Callout tone="warn" className="md:col-span-2">
              No weight yet: this style will not count towards the customer’s minimum order weight.
            </Callout>
          )}
        </CardBody>
      </Card>

      <DescriptionCard {...props} />
      <SpecsCard {...props} />
    </div>
  );
}
