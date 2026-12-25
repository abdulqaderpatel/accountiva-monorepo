import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { EstimatePayload, EstimateStatus } from '@accountiva/shared';
import api, { getActiveOrganizationId } from '../client';

export interface EstimateFilters {
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export type EstimateRecord = Partial<EstimatePayload> & {
  id?: string;
  estimateNumber?: string;
  [key: string]: unknown;
};

function readNextNumber(data: unknown): string {
  if (!data || typeof data !== 'object') {
    throw new Error('The next estimate number response was invalid.');
  }
  const nextNumber = (data as { nextNumber?: unknown }).nextNumber;
  if (typeof nextNumber !== 'string' || nextNumber.trim() === '') {
    throw new Error('The next estimate number response was invalid.');
  }
  return nextNumber.trim();
}

export async function fetchNextEstimateNumber(): Promise<string> {
  const { data } = await api.get('/estimates/next-number');
  return readNextNumber(data);
}

export async function fetchEstimate(id: string): Promise<EstimateRecord> {
  const { data } = await api.get(`/estimates/${id}`);
  return data;
}

export async function createEstimate(payload: EstimatePayload): Promise<EstimateRecord> {
  const { data } = await api.post('/estimates', payload);
  return data;
}

export async function updateEstimate(id: string, payload: EstimatePayload): Promise<EstimateRecord> {
  const { data } = await api.patch(`/estimates/${id}`, payload);
  return data;
}

export async function updateEstimateStatus(id: string, status: EstimateStatus): Promise<EstimateRecord> {
  const { data } = await api.patch(`/estimates/${id}/status`, { status });
  return data;
}

export function useEstimates(
  filters?: EstimateFilters,
  options?: { enabled?: boolean },
) {
  const activeOrgId = getActiveOrganizationId();
  return useQuery({
    queryKey: ['estimates', activeOrgId, filters],
    queryFn: async ({ signal }) => {
      const { data } = await api.get('/estimates', { params: filters, signal });
      return data;
    },
    enabled: options?.enabled,
  });
}

export function useEstimate(id: string) {
  const activeOrgId = getActiveOrganizationId();
  return useQuery({
    queryKey: ['estimates', activeOrgId, id],
    queryFn: async () => {
      const { data } = await api.get(`/estimates/${id}`);
      return data;
    },
    enabled: Boolean(id),
  });
}

export function useCreateEstimate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: EstimatePayload | Record<string, unknown>) =>
      createEstimate(payload as EstimatePayload),
    onSuccess: () => {
      const activeOrgId = getActiveOrganizationId();
      queryClient.invalidateQueries({ queryKey: ['estimates', activeOrgId] });
      queryClient.invalidateQueries({ queryKey: ['estimates', 'next-number', activeOrgId] });
    },
  });
}

export function useNextEstimateNumber(options?: { enabled?: boolean }) {
  const activeOrgId = getActiveOrganizationId();
  return useQuery({
    queryKey: ['estimates', 'next-number', activeOrgId],
    queryFn: () => fetchNextEstimateNumber(),
    enabled: options?.enabled !== false && Boolean(activeOrgId),
    staleTime: 60_000,
  });
}

export function useUpdateEstimate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: EstimatePayload | Record<string, unknown> }) =>
      updateEstimate(id, payload as EstimatePayload),
    onSuccess: (_, { id }) => {
      const activeOrgId = getActiveOrganizationId();
      queryClient.invalidateQueries({ queryKey: ['estimates', activeOrgId] });
      queryClient.invalidateQueries({ queryKey: ['estimates', activeOrgId, id] });
    },
  });
}

export function useUpdateEstimateStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: EstimateStatus }) =>
      updateEstimateStatus(id, status),
    onSuccess: (_, { id }) => {
      const activeOrgId = getActiveOrganizationId();
      queryClient.invalidateQueries({ queryKey: ['estimates', activeOrgId] });
      queryClient.invalidateQueries({ queryKey: ['estimates', activeOrgId, id] });
    },
  });
}

export function useDeleteEstimate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await api.delete(`/estimates/${id}`);
      return data;
    },
    onSuccess: (_, id) => {
      const activeOrgId = getActiveOrganizationId();
      queryClient.invalidateQueries({ queryKey: ['estimates', activeOrgId] });
      queryClient.invalidateQueries({ queryKey: ['estimates', activeOrgId, id] });
    },
  });
}

export async function sendEstimate(
  id: string,
  payload: { recipientEmail?: string; subject?: string; message?: string }
): Promise<{ message: string }> {
  const { data } = await api.post(`/estimates/${id}/send`, payload);
  return data;
}

export function useSendEstimate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: { recipientEmail?: string; subject?: string; message?: string };
    }) => sendEstimate(id, payload),
    onSuccess: (_, { id }) => {
      const activeOrgId = getActiveOrganizationId();
      queryClient.invalidateQueries({ queryKey: ['estimates', activeOrgId] });
      queryClient.invalidateQueries({ queryKey: ['estimates', activeOrgId, id] });
    },
  });
}
