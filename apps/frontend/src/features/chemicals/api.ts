import type { ApiSuccessResponse, PublicChemicalDetailDTO, PublicChemicalSummaryDTO } from '@msds/shared';
import { api } from '@/api/client';

export const chemicalsApi = {
  async listPublic(params: { q?: string; lang?: 'EN' | 'VI'; page: number; limit: number | 'all' }) {
    const res = await api.get<ApiSuccessResponse<PublicChemicalSummaryDTO[]>>('/public/chemicals', { params });
    return res.data;
  },

  async getPublicDetail(id: string) {
    const res = await api.get<ApiSuccessResponse<PublicChemicalDetailDTO>>(`/public/chemicals/${id}`);
    return res.data.data;
  },
};
