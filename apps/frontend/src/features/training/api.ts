import type {
  ApiSuccessResponse,
  PublicEmployeeSummaryDTO,
  PublicEmployeeTrainingDetailDTO,
} from '@msds/shared';
import { api } from '@/api/client';

export const trainingApi = {
  async listPublicEmployees(params: { q?: string; page: number; limit: number | 'all' }) {
    const res = await api.get<ApiSuccessResponse<PublicEmployeeSummaryDTO[]>>(
      '/public/training/employees',
      { params },
    );
    return res.data;
  },

  async getPublicEmployeeDetail(employeeId: string) {
    const res = await api.get<ApiSuccessResponse<PublicEmployeeTrainingDetailDTO>>(
      `/public/training/employees/${employeeId}`,
    );
    return res.data.data;
  },
};
