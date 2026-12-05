import { baseApi } from '@/store/baseApi';
import type { AssignBody, AssignResult, MediaList, MediaUsageDetail, MediaUse, UsagePatch, UsageProduct } from '@/features/admin/media/libraryTypes';
import type { ApiEnvelope, Media } from '@/types/api';

export interface MediaListArgs {
  page: number;
  limit: number;
  type?: Media['type'];
  status?: Media['status'];
  q?: string;
  /** "unused" is the inbox: photos that are not attached to anything yet. */
  use?: MediaUse;
  productId?: string;
  categoryId?: string;
  lowRes?: boolean;
}

const unwrap = <T>(res: ApiEnvelope<T>) => res.data;

/** Tags that must refresh after a photo is attached, moved, edited or removed. */
const linkTags = (mediaIds: string[], productIds: string[]) => [
  { type: 'Media' as const, id: 'LIST' },
  ...mediaIds.flatMap((id) => [{ type: 'Media' as const, id }, { type: 'Media' as const, id: `${id}:usage` }]),
  { type: 'Product' as const, id: 'LIST' },
  ...productIds.map((id) => ({ type: 'Product' as const, id })),
];

/**
 * Uploading is not an RTK Query endpoint: it needs byte-level progress, which
 * fetch cannot report. See features/admin/media/uploadMedia.ts; it invalidates
 * the 'Media' tag when a file has been accepted.
 */
export const mediaApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    listMedia: build.query<MediaList, MediaListArgs>({
      query: ({ lowRes, ...params }) => ({ url: '/admin/media', params: { ...params, ...(lowRes ? { lowRes: true } : {}) } }),
      transformResponse: (res: ApiEnvelope<MediaList['items']>) => ({ items: res.data, meta: res.meta as unknown as MediaList['meta'] }),
      providesTags: (result) => [
        { type: 'Media', id: 'LIST' },
        ...(result?.items ?? []).map((m) => ({ type: 'Media' as const, id: m.id })),
      ],
    }),

    /** Polled while a file is still processing. */
    getMedia: build.query<Media, string>({
      query: (id) => `/admin/media/${id}`,
      transformResponse: unwrap<Media>,
      providesTags: (_r, _e, id) => [{ type: 'Media', id }],
    }),

    /** Where one photo is used: products (with colour), categories, collections, home blocks and settings. */
    getMediaUsage: build.query<MediaUsageDetail, string>({
      query: (id) => `/admin/media/${id}/usage`,
      transformResponse: unwrap<MediaUsageDetail>,
      providesTags: (_r, _e, id) => [{ type: 'Media', id: `${id}:usage` }],
    }),

    /** Attaches many photos to one product and colour in a single call. */
    assignMedia: build.mutation<AssignResult, AssignBody>({
      query: (body) => ({ url: '/admin/media/assign', method: 'POST', body }),
      transformResponse: unwrap<AssignResult>,
      invalidatesTags: (_r, _e, { mediaIds, productId }) => linkTags(mediaIds, [productId]),
    }),

    /** Changes the colour, the alt text or the cover flag of one photo on one product, without removing it. */
    patchMediaUsage: build.mutation<UsageProduct, { mediaId: string; productId: string; body: UsagePatch }>({
      query: ({ mediaId, productId, body }) => ({ url: `/admin/media/${mediaId}/products/${productId}`, method: 'PATCH', body }),
      transformResponse: unwrap<UsageProduct>,
      invalidatesTags: (_r, _e, { mediaId, productId }) => linkTags([mediaId], [productId]),
    }),

    /** Moves a photo from one product to another in one step. */
    moveMedia: build.mutation<UsageProduct, { mediaId: string; fromProductId: string; toProductId: string; colourId: string | null }>({
      query: ({ mediaId, ...body }) => ({ url: `/admin/media/${mediaId}/move`, method: 'POST', body }),
      transformResponse: unwrap<UsageProduct>,
      invalidatesTags: (_r, _e, { mediaId, fromProductId, toProductId }) => linkTags([mediaId], [fromProductId, toProductId]),
    }),

    /** Detaches a photo from a product. The file stays in the library. */
    unlinkMedia: build.mutation<null, { mediaId: string; productId: string }>({
      query: ({ mediaId, productId }) => ({ url: `/admin/media/${mediaId}/products/${productId}`, method: 'DELETE' }),
      transformResponse: () => null,
      invalidatesTags: (_r, _e, { mediaId, productId }) => linkTags([mediaId], [productId]),
    }),

    /** Marks a photo as enhanced or real; every product showing it changes with it. */
    setImageOrigin: build.mutation<Media, { id: string; isEnhanced: boolean }>({
      query: ({ id, isEnhanced }) => ({ url: `/admin/media/${id}`, method: 'PATCH', body: { isEnhanced } }),
      transformResponse: unwrap<Media>,
      invalidatesTags: (_r, _e, { id }) => [{ type: 'Media', id }, { type: 'Media', id: 'LIST' }, { type: 'Product', id: 'LIST' }],
    }),

    retryMedia: build.mutation<Media, string>({
      query: (id) => ({ url: `/admin/media/${id}/retry`, method: 'POST' }),
      transformResponse: unwrap<Media>,
      invalidatesTags: (_r, _e, id) => [{ type: 'Media', id }, { type: 'Media', id: 'LIST' }],
    }),

    /** Fails with 409 and a readable message while the file is used on the website. */
    deleteMedia: build.mutation<null, string>({
      query: (id) => ({ url: `/admin/media/${id}`, method: 'DELETE' }),
      transformResponse: () => null,
      invalidatesTags: [{ type: 'Media', id: 'LIST' }],
    }),
  }),
});

export const {
  useListMediaQuery,
  useGetMediaQuery,
  useLazyGetMediaQuery,
  useGetMediaUsageQuery,
  useAssignMediaMutation,
  usePatchMediaUsageMutation,
  useMoveMediaMutation,
  useUnlinkMediaMutation,
  useSetImageOriginMutation,
  useRetryMediaMutation,
  useDeleteMediaMutation,
} = mediaApi;
