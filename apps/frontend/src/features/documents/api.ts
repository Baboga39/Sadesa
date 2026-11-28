import type { ApiSuccessResponse, DocumentLanguage } from '@msds/shared';
import { api } from '@/api/client';

export interface PublicDocumentDetail {
  id: string;
  chemicalId: string;
  language: DocumentLanguage;
  version: string;
  revisionDate: string;
  fileSize: number;
  originalFileName: string;
  mimeType?: string;
  chemical: {
    id: string;
    chemicalCode: string;
    chemicalName: string;
  };
}

export const documentsApi = {
  async getPublicDocument(docId: string) {
    const res = await api.get<ApiSuccessResponse<PublicDocumentDetail>>(`/public/documents/${docId}`);
    return res.data.data;
  },
};
