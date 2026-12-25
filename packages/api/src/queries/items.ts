import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api, { getActiveOrganizationId } from '../client';

export interface ItemFilters {
  search?: string;
  type?: string;
  page?: number;
  limit?: number;
}

export function useItems(
  filters?: ItemFilters,
  options?: { enabled?: boolean },
) {
  const activeOrgId = getActiveOrganizationId();
  return useQuery({
    queryKey: ['items', activeOrgId, filters],
    queryFn: async ({ signal }) => {
      const { data } = await api.get('/items', { params: filters, signal });
      return data;
    },
    enabled: options?.enabled,
  });
}

export function useItem(id: string) {
  const activeOrgId = getActiveOrganizationId();
  return useQuery({
    queryKey: ['items', activeOrgId, id],
    queryFn: async () => {
      const { data } = await api.get(`/items/${id}`);
      return data;
    },
    enabled: Boolean(id),
  });
}

export function useCreateItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: any) => {
      const { data } = await api.post('/items', payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['items'] });
    },
  });
}

export function useUpdateItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: any }) => {
      const { data } = await api.put(`/items/${id}`, payload);
      return data;
    },
    onSuccess: (_, { id }) => {
      const activeOrgId = getActiveOrganizationId();
      queryClient.invalidateQueries({ queryKey: ['items', activeOrgId] });
      queryClient.invalidateQueries({ queryKey: ['items', activeOrgId, id] });
    },
  });
}

export function useDeleteItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await api.delete(`/items/${id}`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['items'] });
    },
  });
}

export function useBulkImportItems() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      items,
      duplicateStrategy = 'skip',
    }: {
      items: any[];
      duplicateStrategy?: 'skip' | 'update' | 'error';
    }) => {
      const { data } = await api.post('/items/bulk-import', {
        items,
        duplicateStrategy,
      });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['items'] });
    },
  });
}

