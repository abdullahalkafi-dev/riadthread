'use client';

import { Card, CardBody, CardHeader, Field, Input, Textarea } from '@/components/admin';
import { RichTextEditor } from '@/components/admin/forms/RichTextEditor';
import type { TabProps } from './types';

export function DescriptionCard({ draft, update }: TabProps) {
  return (
    <Card>
      <CardHeader title="Description" />
      <CardBody className="space-y-2">
        <RichTextEditor label="Description" value={draft.descriptionHtml} onChange={(descriptionHtml) => update({ descriptionHtml })} minHeight={160} />
        <p className="text-xs text-ink-mute">Shown in the “Description” tab on the product page.</p>
      </CardBody>
    </Card>
  );
}

/** The two facts every buyer asks about. */
export function SpecsCard({ draft, update, errors }: TabProps) {
  const setSpecs = (patch: Partial<typeof draft.specs>) => update({ specs: { ...draft.specs, ...patch } });
  return (
    <Card>
      <CardHeader title="Fabric and care" />
      <CardBody className="grid gap-3.5 md:grid-cols-2">
        <Field label="Fabric" htmlFor="s-fabric" error={errors['specs.fabric']}>
          <Input id="s-fabric" value={draft.specs.fabric} onChange={(e) => setSpecs({ fabric: e.target.value })} placeholder="e.g. Cashmere" />
        </Field>
        <Field label="Care" htmlFor="s-care">
          <Input id="s-care" value={draft.specs.care} onChange={(e) => setSpecs({ care: e.target.value })} placeholder="Gentle 30° wash or dry clean; cool iron on reverse." />
        </Field>
      </CardBody>
    </Card>
  );
}

/** Rarely changed detail fields, kept on the Advanced tab. */
export function MoreSpecsCard({ draft, update }: TabProps) {
  const setSpecs = (patch: Partial<typeof draft.specs>) => update({ specs: { ...draft.specs, ...patch } });
  return (
    <Card>
      <CardHeader title="More product details" />
      <CardBody className="grid gap-3.5 md:grid-cols-2">
        <Field label="Fabric filter label" htmlFor="s-fabric-type" hint="One word shown in the Fabric filter on the collection page. Empty uses the last word of the fabric.">
          <Input id="s-fabric-type" value={draft.specs.fabricType} onChange={(e) => setSpecs({ fabricType: e.target.value })} placeholder="Cashmere" />
        </Field>
        <Field label="Made in" htmlFor="s-origin">
          <Input id="s-origin" value={draft.specs.origin} onChange={(e) => setSpecs({ origin: e.target.value })} />
        </Field>
        <Field label="Fit notes" htmlFor="s-fit" className="md:col-span-2">
          <Input id="s-fit" value={draft.specs.fit} onChange={(e) => setSpecs({ fit: e.target.value })} />
        </Field>
      </CardBody>
    </Card>
  );
}

export function InfoBoxesCard({ draft, update }: TabProps) {
  const setOverrides = (patch: Partial<typeof draft.overrides>) => update({ overrides: { ...draft.overrides, ...patch } });
  return (
    <Card>
      <CardHeader
        title={
          <>
            Product page info boxes
            <span className="mt-0.5 block font-sans text-[13px] text-ink-soft">Empty fields use the defaults from Settings.</span>
          </>
        }
      />
      <CardBody className="space-y-3.5">
        <div className="grid gap-3.5 md:grid-cols-2">
          <Field label="Dispatch" htmlFor="o-dispatch">
            <Input id="o-dispatch" value={draft.overrides.dispatch} onChange={(e) => setOverrides({ dispatch: e.target.value })} placeholder="Using the site default" />
          </Field>
          <Field label="Samples" htmlFor="o-samples">
            <Input id="o-samples" value={draft.overrides.samples} onChange={(e) => setOverrides({ samples: e.target.value })} placeholder="Using the site default" />
          </Field>
        </div>
        <Field label="Packing & delivery text" htmlFor="o-ship">
          <Textarea id="o-ship" value={draft.overrides.shipText} onChange={(e) => setOverrides({ shipText: e.target.value })} className="!min-h-[70px]" placeholder="Using the site default text" />
        </Field>
      </CardBody>
    </Card>
  );
}
