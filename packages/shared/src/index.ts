import { z } from 'zod';

export const DocumentLanguageSchema = z.enum(['EN', 'VI']);
export type DocumentLanguage = z.infer<typeof DocumentLanguageSchema>;

export const DocumentStatusSchema = z.enum(['ACTIVE', 'ARCHIVED', 'INACTIVE']);
export type DocumentStatus = z.infer<typeof DocumentStatusSchema>;

export const AdminRoleSchema = z.enum(['SUPER_ADMIN', 'ADMIN']);
export type AdminRole = z.infer<typeof AdminRoleSchema>;

export const AdminPermissionSchema = z.enum([
  'CHEMICALS_MANAGE',
  'DOCUMENTS_UPLOAD',
  'DOCUMENTS_DELETE',
  'QR_MANAGE',
  'AUDIT_VIEW',
  'USERS_MANAGE',
  'TRAINING_MANAGE',
]);
export type AdminPermission = z.infer<typeof AdminPermissionSchema>;

export const ALL_ADMIN_PERMISSIONS: AdminPermission[] = [
  'CHEMICALS_MANAGE',
  'DOCUMENTS_UPLOAD',
  'DOCUMENTS_DELETE',
  'QR_MANAGE',
  'AUDIT_VIEW',
  'USERS_MANAGE',
  'TRAINING_MANAGE',
];

export const PERMISSION_DEFINITIONS: Array<{
  key: AdminPermission;
  label: string;
  description: string;
}> = [
  {
    key: 'CHEMICALS_MANAGE',
    label: 'Manage Chemicals',
    description: 'Create, edit, bulk import, and activate/deactivate chemicals.',
  },
  {
    key: 'DOCUMENTS_UPLOAD',
    label: 'Upload & Publish MSDS',
    description: 'Upload PDF documents and switch active document versions.',
  },
  {
    key: 'DOCUMENTS_DELETE',
    label: 'Delete MSDS Documents',
    description: 'Permanently delete MSDS documents (recorded in audit logs).',
  },
  {
    key: 'QR_MANAGE',
    label: 'QR Code & Portal URL',
    description: 'Manage global QR code downloads and public portal URL settings.',
  },
  {
    key: 'AUDIT_VIEW',
    label: 'View Audit Logs',
    description: 'Inspect system activity and compliance audit trails.',
  },
  {
    key: 'USERS_MANAGE',
    label: 'Manage Users & Permissions',
    description: 'Create admin accounts, assign roles, and configure permissions.',
  },
  {
    key: 'TRAINING_MANAGE',
    label: 'Manage Training & Employees',
    description: 'Manage employees, training courses, and employee training records.',
  },
];

export const CreateAdminUserSchema = z.object({
  username: z.string().trim().min(3, 'Username must be at least 3 characters').max(50),
  email: z.string().trim().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100),
  role: AdminRoleSchema.default('ADMIN'),
  permissions: z.array(AdminPermissionSchema).default([]),
  isActive: z.boolean().default(true),
});
export type CreateAdminUserInput = z.infer<typeof CreateAdminUserSchema>;

export const UpdateAdminUserStatusSchema = z.object({
  isActive: z.boolean(),
});
export type UpdateAdminUserStatusInput = z.infer<typeof UpdateAdminUserStatusSchema>;

export const UpdateAdminUserSchema = z.object({
  email: z.string().trim().email('Invalid email address').optional(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100).optional().or(z.literal('')),
  role: AdminRoleSchema.optional(),
  permissions: z.array(AdminPermissionSchema).optional(),
  isActive: z.boolean().optional(),
});
export type UpdateAdminUserInput = z.infer<typeof UpdateAdminUserSchema>;

export const LANGUAGE_LABELS: Record<DocumentLanguage, string> = {
  EN: 'English',
  VI: 'Tiếng Việt',
};

export const LANGUAGE_ENGLISH_LABELS: Record<DocumentLanguage, string> = {
  EN: 'English',
  VI: 'Vietnamese',
};

// --- Auth Schemas ---
export const LoginRequestSchema = z.object({
  identifier: z.string().trim().min(1, 'Username or email is required'),
  password: z.string().min(1, 'Password is required'),
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

// --- Chemical Schemas ---
export const CreateChemicalSchema = z.object({
  chemicalCode: z
    .string()
    .trim()
    .min(1, 'Chemical code is required')
    .max(50, 'Chemical code must be at most 50 characters'),
  chemicalName: z
    .string()
    .trim()
    .min(1, 'Chemical name is required')
    .max(200, 'Chemical name must be at most 200 characters'),
  description: z
    .string()
    .trim()
    .max(1000, 'Description must be at most 1000 characters')
    .optional()
    .nullable(),
  isActive: z.boolean().optional().default(true),
});
export type CreateChemicalInput = z.infer<typeof CreateChemicalSchema>;

export const UpdateChemicalSchema = CreateChemicalSchema.partial();
export type UpdateChemicalInput = z.infer<typeof UpdateChemicalSchema>;

export const UpdateChemicalStatusSchema = z.object({
  isActive: z.boolean(),
});
export type UpdateChemicalStatusInput = z.infer<typeof UpdateChemicalStatusSchema>;

export const BulkImportChemicalsSchema = z.object({
  items: z
    .array(CreateChemicalSchema)
    .min(1, 'At least one chemical is required')
    .max(500, 'Maximum 500 chemicals per import'),
  skipDuplicates: z.boolean().optional().default(true),
});
export type BulkImportChemicalsInput = z.infer<typeof BulkImportChemicalsSchema>;

// --- Document Schemas ---
export const UploadDocumentMetadataSchema = z.object({
  chemicalId: z.string().uuid('Invalid chemical ID'),
  language: DocumentLanguageSchema,
  version: z
    .string()
    .trim()
    .min(1, 'Version is required')
    .max(30, 'Version must be at most 30 characters'),
  revisionDate: z.string().refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Invalid revision date',
  }),
  notes: z.string().trim().max(500, 'Notes must be at most 500 characters').optional().nullable(),
});
export type UploadDocumentMetadata = z.infer<typeof UploadDocumentMetadataSchema>;

// --- Settings Schemas ---
export const UpdatePublicUrlSchema = z.object({
  publicUrl: z
    .string()
    .trim()
    .url('Please enter a valid URL (including https:// or http://)')
    .refine(
      (val) => {
        try {
          const parsed = new URL(val);
          return parsed.protocol === 'http:' || parsed.protocol === 'https:';
        } catch {
          return false;
        }
      },
      { message: 'URL must use http:// or https:// protocol' },
    ),
});
export type UpdatePublicUrlInput = z.infer<typeof UpdatePublicUrlSchema>;

// --- API Response Types ---
export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface PublicDocumentDTO {
  id: string;
  chemicalId: string;
  language: DocumentLanguage;
  version: string;
  revisionDate: string;
  fileSize: number;
  originalFileName: string;
  mimeType?: string;
}

export interface PublicChemicalSummaryDTO {
  id: string;
  chemicalCode: string;
  chemicalName: string;
  description: string | null;
  availableLanguages: DocumentLanguage[];
  lastUpdated: string | null;
}

export interface PublicChemicalDetailDTO {
  id: string;
  chemicalCode: string;
  chemicalName: string;
  description: string | null;
  documents: PublicDocumentDTO[];
}

// --- Employee & Training Schemas ---
const validDateString = z.string().refine((val) => !Number.isNaN(Date.parse(val)), {
  message: 'Invalid date format',
});

export const CreateEmployeeSchema = z.object({
  employeeCode: z
    .string()
    .trim()
    .min(1, 'Employee code is required')
    .max(50, 'Employee code must be at most 50 characters'),
  fullName: z
    .string()
    .trim()
    .min(1, 'Full name is required')
    .max(150, 'Full name must be at most 150 characters'),
  dateOfBirth: validDateString,
  department: z
    .string()
    .trim()
    .min(1, 'Department is required')
    .max(100, 'Department must be at most 100 characters'),
  onboardDate: validDateString,
  isActive: z.boolean().optional().default(true),
});
export type CreateEmployeeInput = z.infer<typeof CreateEmployeeSchema>;

export const UpdateEmployeeSchema = CreateEmployeeSchema.partial();
export type UpdateEmployeeInput = z.infer<typeof UpdateEmployeeSchema>;

export const UpdateEmployeeStatusSchema = z.object({
  isActive: z.boolean(),
});
export type UpdateEmployeeStatusInput = z.infer<typeof UpdateEmployeeStatusSchema>;

export const BulkImportEmployeesSchema = z.object({
  items: z
    .array(CreateEmployeeSchema)
    .min(1, 'At least one employee is required')
    .max(500, 'Maximum 500 employees per import'),
  skipDuplicates: z.boolean().optional().default(true),
});
export type BulkImportEmployeesInput = z.infer<typeof BulkImportEmployeesSchema>;

export const CreateTrainingCourseSchema = z.object({
  courseCode: z
    .string()
    .trim()
    .min(1, 'Course code is required')
    .max(50, 'Course code must be at most 50 characters'),
  title: z
    .string()
    .trim()
    .min(1, 'Course title is required')
    .max(200, 'Course title must be at most 200 characters'),
  description: z
    .string()
    .trim()
    .max(1000, 'Description must be at most 1000 characters')
    .optional()
    .nullable(),
  category: z
    .string()
    .trim()
    .max(100, 'Category must be at most 100 characters')
    .optional()
    .nullable(),
  trainer: z
    .string()
    .trim()
    .max(150, 'Trainer name must be at most 150 characters')
    .optional()
    .nullable(),
  sessionDate: validDateString.optional().nullable(),
  isMandatory: z.boolean().optional().default(true),
  isActive: z.boolean().optional().default(true),
  targetDepartments: z.array(z.string().trim().min(1)).optional().default([]),
});
export type CreateTrainingCourseInput = z.infer<typeof CreateTrainingCourseSchema>;

export const UpdateTrainingCourseSchema = CreateTrainingCourseSchema.partial();
export type UpdateTrainingCourseInput = z.infer<typeof UpdateTrainingCourseSchema>;

export const UpdateTrainingCourseStatusSchema = z.object({
  isActive: z.boolean(),
});
export type UpdateTrainingCourseStatusInput = z.infer<typeof UpdateTrainingCourseStatusSchema>;

export const UpsertTrainingRecordSchema = z.object({
  employeeId: z.string().uuid('Invalid employee ID'),
  courseId: z.string().uuid('Invalid course ID'),
  completed: z.boolean(),
  completedAt: validDateString.optional().nullable(),
  trainerName: z.string().trim().max(150).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});
export type UpsertTrainingRecordInput = z.infer<typeof UpsertTrainingRecordSchema>;

export const BulkCourseAttendanceSchema = z.object({
  completedEmployeeIds: z.array(z.string().uuid('Invalid employee ID')),
  completedAt: validDateString.optional().nullable(),
  trainerName: z.string().trim().max(150).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});
export type BulkCourseAttendanceInput = z.infer<typeof BulkCourseAttendanceSchema>;

export interface EmployeeDTO {
  id: string;
  employeeCode: string;
  fullName: string;
  dateOfBirth: string;
  department: string;
  onboardDate: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  completedCount?: number;
  totalActiveCourses?: number;
}

export interface TrainingCourseDTO {
  id: string;
  courseCode: string;
  title: string;
  description: string | null;
  category: string | null;
  trainer: string | null;
  sessionDate: string | null;
  isMandatory: boolean;
  isActive: boolean;
  targetDepartments: string[];
  createdAt: string;
  updatedAt: string;
  completedCount?: number;
  totalActiveEmployees?: number;
}

export interface PublicTrainingCourseStatusDTO {
  courseId: string;
  courseCode: string;
  title: string;
  description: string | null;
  category: string | null;
  trainer: string | null;
  sessionDate: string | null;
  isMandatory: boolean;
  targetDepartments?: string[];
  completed: boolean;
  completedAt: string | null;
  trainerName: string | null;
  notes: string | null;
}

export interface PublicEmployeeSummaryDTO {
  id: string;
  employeeCode: string;
  fullName: string;
  dateOfBirth: string;
  department: string;
  onboardDate: string;
  completedCount: number;
  totalCourses: number;
}

export interface PublicEmployeeTrainingDetailDTO {
  employee: {
    id: string;
    employeeCode: string;
    fullName: string;
    dateOfBirth: string;
    department: string;
    onboardDate: string;
  };
  summary: {
    completedCount: number;
    pendingCount: number;
    totalCourses: number;
  };
  completedCourses: PublicTrainingCourseStatusDTO[];
  pendingCourses: PublicTrainingCourseStatusDTO[];
}
