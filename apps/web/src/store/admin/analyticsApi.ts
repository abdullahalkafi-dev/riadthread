import type { ProductStatsQuery } from '@riad/shared';
import type { ApiEnvelope, ProductStats } from '@/types/api';
import { baseApi } from '../baseApi';

export const analyticsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /** Views, visitors, clicks and enquiries per product over the last N days (the API fills in the defaults). */
    getProductStats: build.query<ProductStats, Partial<ProductStatsQuery> | void>({
      query: (args) => ({ url: '/admin/analytics/products', params: { ...args } }),
      transformResponse: (res: ApiEnvelope<ProductStats>) => res.data,
      providesTags: ['Overview'],
    }),
  }),
});

export const { useGetProductStatsQuery } = analyticsApi;
