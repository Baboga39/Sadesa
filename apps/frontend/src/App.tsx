import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Toaster } from "sonner";
import { I18nProvider } from "@/i18n/I18nContext";

import { PublicLayout } from "@/layout/PublicLayout";
import { PublicLibraryPage } from "@/pages/public/PublicLibraryPage";
import { PublicChemicalDetailPage } from "@/pages/public/PublicChemicalDetailPage";

const PublicPdfViewerPage = lazy(() =>
  import("@/pages/public/PublicPdfViewerPage").then((m) => ({
    default: m.PublicPdfViewerPage,
  })),
);
const PublicTrainingLookupPage = lazy(() =>
  import("@/pages/public/PublicTrainingLookupPage").then((m) => ({
    default: m.PublicTrainingLookupPage,
  })),
);
const AdminLoginPage = lazy(() =>
  import("@/pages/admin/AdminLoginPage").then((m) => ({
    default: m.AdminLoginPage,
  })),
);
const AdminLayout = lazy(() =>
  import("@/layout/AdminLayout").then((m) => ({
    default: m.AdminLayout,
  })),
);
const AdminOverviewPage = lazy(() =>
  import("@/pages/admin/AdminOverviewPage").then((m) => ({
    default: m.AdminOverviewPage,
  })),
);
const AdminChemicalsPage = lazy(() =>
  import("@/pages/admin/AdminChemicalsPage").then((m) => ({
    default: m.AdminChemicalsPage,
  })),
);
const AdminDocumentsPage = lazy(() =>
  import("@/pages/admin/AdminDocumentsPage").then((m) => ({
    default: m.AdminDocumentsPage,
  })),
);
const AdminQrCodePage = lazy(() =>
  import("@/pages/admin/AdminQrCodePage").then((m) => ({
    default: m.AdminQrCodePage,
  })),
);
const AdminSettingsPage = lazy(() =>
  import("@/pages/admin/AdminSettingsPage").then((m) => ({
    default: m.AdminSettingsPage,
  })),
);
const AdminUsersPage = lazy(() =>
  import("@/pages/admin/AdminUsersPage").then((m) => ({
    default: m.AdminUsersPage,
  })),
);
const AdminEmployeesPage = lazy(() =>
  import("@/pages/admin/AdminEmployeesPage").then((m) => ({
    default: m.AdminEmployeesPage,
  })),
);
const AdminTrainingCoursesPage = lazy(() =>
  import("@/pages/admin/AdminTrainingCoursesPage").then((m) => ({
    default: m.AdminTrainingCoursesPage,
  })),
);
const AdminTrainingHistoryPage = lazy(() =>
  import("@/pages/admin/AdminTrainingHistoryPage").then((m) => ({
    default: m.AdminTrainingHistoryPage,
  })),
);

function RouteFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
    </div>
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  return (
    <I18nProvider>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              {/* Public Chemical Portal */}
              <Route element={<PublicLayout />}>
                <Route path="/" element={<PublicLibraryPage />} />
                <Route
                  path="/chemicals/:id"
                  element={<PublicChemicalDetailPage />}
                />
                <Route
                  path="/chemicals/:id/documents/:docId"
                  element={<PublicPdfViewerPage />}
                />
                <Route
                  path="/training"
                  element={<PublicTrainingLookupPage />}
                />
              </Route>

              {/* Admin Portal */}
              <Route path="/admin/login" element={<AdminLoginPage />} />
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<AdminOverviewPage />} />
                <Route path="chemicals" element={<AdminChemicalsPage />} />
                <Route path="documents" element={<AdminDocumentsPage />} />
                <Route path="employees" element={<AdminEmployeesPage />} />
                <Route
                  path="training-courses"
                  element={<AdminTrainingCoursesPage />}
                />
                <Route
                  path="training-history"
                  element={<AdminTrainingHistoryPage />}
                />
                <Route path="qr-code" element={<AdminQrCodePage />} />
                <Route path="users" element={<AdminUsersPage />} />
                <Route path="settings" element={<AdminSettingsPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
        <Toaster position="top-right" richColors closeButton />
      </QueryClientProvider>
    </I18nProvider>
  );
}

export default App;
