import type { AdminUser, ApiEnvelope } from '@/types/api';
import { baseApi } from '../baseApi';

export const accountApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    updateAccount: build.mutation<AdminUser, { name?: string; email?: string }>({
      query: (body) => ({ url: '/admin/account', method: 'PATCH', body }),
      transformResponse: (res: ApiEnvelope<{ user: AdminUser }>) => res.data.user,
      invalidatesTags: ['Me'],
    }),
    listTeam: build.query<AdminUser[], void>({
      query: () => '/admin/account/team',
      transformResponse: (res: ApiEnvelope<AdminUser[]>) => res.data,
      providesTags: ['Team'],
    }),
    addTeamMember: build.mutation<{ user: AdminUser; password: string }, { name: string; email: string }>({
      query: (body) => ({ url: '/admin/account/team', method: 'POST', body }),
      transformResponse: (res: ApiEnvelope<{ user: AdminUser; password: string }>) => res.data,
      invalidatesTags: ['Team'],
    }),
    removeTeamMember: build.mutation<void, string>({
      query: (id) => ({ url: `/admin/account/team/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Team'],
    }),
    /** Changing the password signs out every other device; this session stays valid. */
    changePassword: build.mutation<void, { currentPassword: string; newPassword: string }>({
      query: (body) => ({ url: '/admin/account/password', method: 'POST', body }),
    }),
  }),
});

export const { useUpdateAccountMutation, useChangePasswordMutation, useListTeamQuery, useAddTeamMemberMutation, useRemoveTeamMemberMutation } = accountApi;
