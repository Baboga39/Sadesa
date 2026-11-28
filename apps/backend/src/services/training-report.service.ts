import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const pdfmake: any = require("pdfmake");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const vfsFonts: Record<string, string> = require("pdfmake/build/vfs_fonts");

let pdfInitialized = false;

function ensurePdfInitialized() {
  if (pdfInitialized) return;
  for (const [filename, base64] of Object.entries(vfsFonts)) {
    pdfmake.sharedVirtualfs.writeFileSync(
      filename,
      Buffer.from(base64, "base64"),
    );
  }
  pdfmake.setFonts({
    Roboto: {
      normal: "Roboto-Regular.ttf",
      bold: "Roboto-Medium.ttf",
      italics: "Roboto-Italic.ttf",
      bolditalics: "Roboto-MediumItalic.ttf",
    },
  });
  pdfmake.setUrlAccessPolicy(() => false);
  pdfmake.setLocalAccessPolicy(() => false);
  pdfInitialized = true;
}

function escapeCsvCell(
  value: string | number | boolean | null | undefined,
): string {
  let str = value == null ? "" : String(value);
  // Prevent CSV / spreadsheet formula injection (DDE)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvBuffer(
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>,
): Buffer {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  // UTF-8 BOM so Microsoft Excel opens Vietnamese accents cleanly
  return Buffer.from("\uFEFF" + lines.join("\r\n"), "utf8");
}

export async function generatePdfBuffer(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  docDefinition: Record<string, any>,
): Promise<Buffer> {
  ensurePdfInitialized();
  const doc = pdfmake.createPdf(docDefinition);
  const buffer: Buffer = await doc.getBuffer();
  return buffer;
}

export interface SummaryReportRow {
  employeeCode: string;
  fullName: string;
  department: string;
  dateOfBirth: string;
  onboardDate: string;
  isActive: boolean;
  completedCount: number;
  totalCourses: number;
  completedTitles: string[];
  pendingTitles: string[];
}

export function buildSummaryPdfDefinition(
  rows: SummaryReportRow[],
  filterNote: string,
) {
  const generatedAt = new Date().toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
  });

  return {
    pageOrientation: "landscape",
    pageSize: "A4",
    pageMargins: [24, 36, 24, 32],
    defaultStyle: {
      font: "Roboto",
      fontSize: 9,
      color: "#111827",
    },
    footer: (currentPage: number, pageCount: number) => ({
      columns: [
        {
          text: `SADESA Training Management · Generated ${generatedAt}`,
          fontSize: 8,
          color: "#6B7280",
          margin: [24, 0, 0, 0],
        },
        {
          text: `Trang ${currentPage} / ${pageCount}`,
          alignment: "right",
          fontSize: 8,
          color: "#6B7280",
          margin: [0, 0, 24, 0],
        },
      ],
    }),
    content: [
      {
        text: "BÁO CÁO TỔNG HỢP ĐÀO TẠO NHÂN VIÊN (TRAINING SUMMARY)",
        fontSize: 14,
        bold: true,
        color: "#C85A00",
        margin: [0, 0, 0, 4],
      },
      {
        text: `Bộ lọc: ${filterNote}  |  Tổng nhân viên: ${rows.length}`,
        fontSize: 9,
        color: "#4B5563",
        margin: [0, 0, 0, 12],
      },
      {
        table: {
          headerRows: 1,
          widths: [58, 110, 72, 60, 60, 48, "*", "*"],
          body: [
            [
              { text: "Mã NV", bold: true, fillColor: "#F3F4F6" },
              { text: "Họ và tên", bold: true, fillColor: "#F3F4F6" },
              { text: "Phòng ban", bold: true, fillColor: "#F3F4F6" },
              { text: "Ngày sinh", bold: true, fillColor: "#F3F4F6" },
              { text: "Onboard", bold: true, fillColor: "#F3F4F6" },
              { text: "Tiến độ", bold: true, fillColor: "#F3F4F6" },
              { text: "Đã training", bold: true, fillColor: "#F3F4F6" },
              { text: "Chưa training", bold: true, fillColor: "#F3F4F6" },
            ],
            ...rows.map((r) => [
              r.employeeCode,
              r.fullName,
              r.department,
              r.dateOfBirth,
              r.onboardDate,
              `${r.completedCount}/${r.totalCourses}`,
              r.completedTitles.length > 0 ? r.completedTitles.join("; ") : "—",
              r.pendingTitles.length > 0
                ? r.pendingTitles.join("; ")
                : "Hoàn tất",
            ]),
          ],
        },
        layout: {
          hLineColor: () => "#E5E7EB",
          vLineColor: () => "#E5E7EB",
          paddingLeft: () => 5,
          paddingRight: () => 5,
          paddingTop: () => 4,
          paddingBottom: () => 4,
        },
      },
    ],
  };
}

export interface HistoryReportRow {
  employeeCode: string;
  fullName: string;
  department: string;
  courseCode: string;
  courseTitle: string;
  completedAt: string;
  recordedBy: string;
  notes: string;
}

export function buildHistoryPdfDefinition(
  rows: HistoryReportRow[],
  filterNote: string,
) {
  const generatedAt = new Date().toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
  });

  return {
    pageOrientation: "landscape",
    pageSize: "A4",
    pageMargins: [24, 36, 24, 32],
    defaultStyle: {
      font: "Roboto",
      fontSize: 9,
      color: "#111827",
    },
    footer: (currentPage: number, pageCount: number) => ({
      columns: [
        {
          text: `SADESA Training History · Generated ${generatedAt}`,
          fontSize: 8,
          color: "#6B7280",
          margin: [24, 0, 0, 0],
        },
        {
          text: `Trang ${currentPage} / ${pageCount}`,
          alignment: "right",
          fontSize: 8,
          color: "#6B7280",
          margin: [0, 0, 24, 0],
        },
      ],
    }),
    content: [
      {
        text: "BÁO CÁO LỊCH SỬ ĐÀO TẠO (TRAINING HISTORY)",
        fontSize: 14,
        bold: true,
        color: "#C85A00",
        margin: [0, 0, 0, 4],
      },
      {
        text: `Bộ lọc: ${filterNote}  |  Tổng bản ghi: ${rows.length}`,
        fontSize: 9,
        color: "#4B5563",
        margin: [0, 0, 0, 12],
      },
      {
        table: {
          headerRows: 1,
          widths: [60, 120, 80, 60, "*", 70, 70, 100],
          body: [
            [
              { text: "Mã NV", bold: true, fillColor: "#F3F4F6" },
              { text: "Họ và tên", bold: true, fillColor: "#F3F4F6" },
              { text: "Phòng ban", bold: true, fillColor: "#F3F4F6" },
              { text: "Mã khóa", bold: true, fillColor: "#F3F4F6" },
              { text: "Khóa training", bold: true, fillColor: "#F3F4F6" },
              { text: "Ngày HT", bold: true, fillColor: "#F3F4F6" },
              { text: "Người ghi", bold: true, fillColor: "#F3F4F6" },
              { text: "Ghi chú", bold: true, fillColor: "#F3F4F6" },
            ],
            ...rows.map((r) => [
              r.employeeCode,
              r.fullName,
              r.department,
              r.courseCode,
              r.courseTitle,
              r.completedAt,
              r.recordedBy,
              r.notes || "—",
            ]),
          ],
        },
        layout: {
          hLineColor: () => "#E5E7EB",
          vLineColor: () => "#E5E7EB",
          paddingLeft: () => 5,
          paddingRight: () => 5,
          paddingTop: () => 4,
          paddingBottom: () => 4,
        },
      },
    ],
  };
}
