'use client';

import { useEffect, useId } from 'react';
import { Select } from '@/components/admin';
import { cn } from '@/lib/cn';
import { useGetProductQuery } from '@/store/admin/productsApi';
import { type AssignValue } from './assignHelpers';
import { NO_COLOUR } from './libraryTypes';
import { useCatalogue } from './useCatalogue';

interface AssignFieldsProps {
  value: AssignValue;
  onChange: (next: AssignValue) => void;
  /** "dark" sits on the selection bar. */
  tone?: 'light' | 'dark';
  /** "row" puts the three fields side by side from small screens up; "stack" always stacks them. */
  layout?: 'row' | 'stack';
  /** Product ids to show as taken (for example, ones this photo is already on). */
  disabledProductIds?: readonly string[];
  className?: string;
}

/**
 * Category, then Product, then Colour. Picking a product fills in its category,
 * and a product that has no colours is set to "General photo" for you.
 */
export function AssignFields({ value, onChange, tone = 'light', layout = 'row', disabledProductIds = [], className }: AssignFieldsProps) {
  const id = useId();
  const { categories, products, isLoading } = useCatalogue();
  const product = useGetProductQuery(value.productId, { skip: !value.productId });
  const colours = product.data?.colours ?? [];

  // A product with no colours has only one sensible choice, so make it.
  useEffect(() => {
    if (value.productId && product.isSuccess && colours.length === 0 && value.colourId === '') onChange({ ...value, colourId: NO_COLOUR });
  }, [value, product.isSuccess, colours.length, onChange]);

  const inCategory = products.filter((p) => !value.categoryId || p.categoryId === value.categoryId);
  const labelClass = cn('mb-1 block text-[12px] font-semibold', tone === 'dark' ? 'text-[#bfae95]' : 'text-ink-soft');
  const grid = layout === 'row' ? 'sm:grid-cols-3' : '';

  return (
    <div className={cn('grid gap-2.5', grid, className)}>
      <div>
        <label htmlFor={`${id}-cat`} className={labelClass}>
          Category
        </label>
        <Select
          id={`${id}-cat`}
          tone={tone}
          value={value.categoryId}
          disabled={isLoading}
          onChange={(e) => onChange({ categoryId: e.target.value, productId: '', colourId: '' })}
        >
          <option value="">{tone === 'dark' ? 'Choose category…' : 'Any category'}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>

      <div>
        <label htmlFor={`${id}-prod`} className={labelClass}>
          Product
        </label>
        <Select
          id={`${id}-prod`}
          tone={tone}
          value={value.productId}
          disabled={isLoading}
          onChange={(e) => {
            const picked = products.find((p) => p.id === e.target.value);
            onChange({ categoryId: picked?.categoryId ?? value.categoryId, productId: e.target.value, colourId: '' });
          }}
        >
          <option value="">Choose product…</option>
          {inCategory.map((p) => (
            <option key={p.id} value={p.id} disabled={disabledProductIds.includes(p.id)}>
              {p.name}
              {disabledProductIds.includes(p.id) ? ' (already added)' : ''}
            </option>
          ))}
        </Select>
      </div>

      <div>
        <label htmlFor={`${id}-col`} className={labelClass}>
          Colour
        </label>
        <Select
          id={`${id}-col`}
          tone={tone}
          value={value.colourId}
          disabled={!value.productId || product.isFetching}
          onChange={(e) => onChange({ ...value, colourId: e.target.value })}
        >
          {!value.productId ? (
            <option value="">Choose a product first</option>
          ) : (
            <>
              <option value="">Choose colour…</option>
              <option value={NO_COLOUR}>General photo (no colour)</option>
              {colours.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </>
          )}
        </Select>
      </div>
    </div>
  );
}
