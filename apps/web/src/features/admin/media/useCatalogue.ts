'use client';

import { useMemo } from 'react';
import { useListProductsQuery } from '@/store/admin/productsApi';
import { useListTaxonomyQuery } from '@/store/admin/taxonomyApi';

export interface CatalogueProduct {
  id: string;
  name: string;
  code: string;
  /** The product list only reports the category's name, so the id is looked up from the categories. */
  categoryId: string | null;
  categoryName: string | null;
}

export interface CatalogueCategory {
  id: string;
  name: string;
}

/**
 * Every category and product, for the dropdowns that attach photos to products.
 * One request each (a catalogue this size fits in a single page of 100), so
 * choosing a product never costs a request per row.
 */
export function useCatalogue() {
  const categories = useListTaxonomyQuery('categories');
  const products = useListProductsQuery({ page: 1, limit: 100 });

  const data = useMemo(() => {
    const cats: CatalogueCategory[] = (categories.data ?? []).map((c) => ({ id: c.id, name: c.name }));
    const idByName = new Map(cats.map((c) => [c.name, c.id]));
    const prods: CatalogueProduct[] = (products.data?.items ?? [])
      .filter((p) => p.status !== 'archived')
      .map((p) => ({ id: p.id, name: p.name, code: p.code, categoryId: p.category ? (idByName.get(p.category) ?? null) : null, categoryName: p.category }));
    return { categories: cats, products: prods };
  }, [categories.data, products.data]);

  return { ...data, isLoading: categories.isLoading || products.isLoading };
}
