/**
 * Seed script – SADESA Chemical MSDS Portal
 *
 * Dữ liệu mẫu:
 *  - 1 admin SUPER_ADMIN
 *  - 100 nhân viên (nhiều phòng ban)
 *  - 200 loại hóa chất (đa dạng ngành da thuộc)
 *  - 15 khóa học / năm (10 lặp lại định kỳ hằng năm, 5 chuyên đề)
 *    → 3 năm (2024, 2025, 2026) = 45 course rows
 *  - Training records liên kết nhân viên ↔ khóa học theo phòng ban & năm gia nhập
 */

import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma.js";
import { env } from "../src/config/env.js";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function pick<T>(arr: T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length];
}

function dateOf(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day));
}

// ─── Reference data ──────────────────────────────────────────────────────────

const LAST_NAMES = [
  "Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Huỳnh", "Phan", "Vũ",
  "Võ", "Đặng", "Bùi", "Đỗ", "Hồ", "Ngô", "Dương", "Lý",
];
const MID_NAMES = [
  "Văn", "Thị", "Minh", "Thu", "Quốc", "Ngọc",
  "Đức", "Thanh", "Hữu", "Bảo", "Gia", "Khánh",
];
const FIRST_NAMES = [
  "An", "Bình", "Châu", "Dũng", "Đạt", "Hà", "Hải", "Hằng",
  "Hiếu", "Hoàng", "Hùng", "Hương", "Khang", "Khoa", "Linh", "Long",
  "Mai", "Minh", "Nam", "Ngân", "Ngọc", "Nhung", "Phong", "Phúc",
  "Phương", "Quân", "Quỳnh", "Sơn", "Tâm", "Thảo", "Thắng", "Thịnh",
  "Thủy", "Trang", "Trung", "Tú", "Tuấn", "Tùng", "Vy", "Yến",
];
const DEPARTMENTS = [
  "Sản xuất",
  "QA/QC",
  "Kho hóa chất",
  "An toàn - HSE",
  "Kỹ thuật",
  "Bảo trì",
  "Đóng gói",
];

// ─── 200 hóa chất ─────────────────────────────────────────────────────────────

const CHEMICAL_CATEGORIES = [
  { prefix: "SADE", type: "Chất hoàn thiện da (Finish Coating)", base: "Gốc nước" },
  { prefix: "BINDER", type: "Chất kết dính da (Binder)", base: "Polyurethane" },
  { prefix: "RETANNER", type: "Chất tái thuộc (Retanning Agent)", base: "Tổng hợp" },
  { prefix: "FATLIQ", type: "Chất dầu mỡ hóa da (Fatliquor)", base: "Sulfit hóa" },
  { prefix: "DYE", type: "Thuốc nhuộm da (Leather Dye)", base: "Anionic" },
  { prefix: "ACID", type: "Axit hữu cơ (Organic Acid)", base: "Hữu cơ" },
  { prefix: "BASE", type: "Kiềm (Alkali/Base)", base: "Vô cơ" },
  { prefix: "SOLV", type: "Dung môi (Solvent)", base: "Hữu cơ" },
  { prefix: "CROSS", type: "Chất liên kết chéo (Crosslinker)", base: "Carbodiimide" },
  { prefix: "PIGM", type: "Pigment màu (Colour Pigment)", base: "Gốc nước" },
];

function buildChemicals(): Array<{
  code: string; name: string; description: string;
}> {
  const chemicals: Array<{ code: string; name: string; description: string }> = [];
  let count = 0;
  for (let cat = 0; cat < CHEMICAL_CATEGORIES.length && count < 200; cat++) {
    const { prefix, type, base } = CHEMICAL_CATEGORIES[cat];
    for (let i = 1; count < 200 && i <= 20; i++, count++) {
      const code = `${String(4000 + count + 1)}`;
      const name = `${prefix} ${["WHITE", "BLACK", "BROWN", "TAN", "RED", "BLUE", "GREY", "BEIGE", "OLIVE", "NAVY"][i % 10]} TP-${String(i).padStart(2, "0")}`;
      chemicals.push({
        code,
        name,
        description: `${type} – ${base}. Mã nội bộ SADESA ${code}. Phiên bản ${2 + (i % 3)}.0.`,
      });
    }
  }
  return chemicals;
}

// ─── 15 khóa học gốc (10 lặp lại + 5 chuyên đề/năm) ─────────────────────────

interface CourseTemplate {
  baseCode: string;         // e.g. "TRN-001"
  title: string;
  description: string;
  category: string;
  trainerRole: string;
  monthDay: [number, number]; // [month, day] session date
  isMandatory: boolean;
  targetDepartments: string[];
  isAnnualRecurring: boolean; // true = lặp 3 năm
}

const COURSE_TEMPLATES: CourseTemplate[] = [
  // ── 10 khóa lặp lại hằng năm ─────────────────────────────────────────────
  {
    baseCode: "TRN-001",
    title: "An toàn hóa chất cơ bản (MSDS & GHS)",
    description: "Đọc hiểu phiếu an toàn hóa chất MSDS, nhận biết nhãn cảnh báo GHS và quy tắc lưu trữ an toàn.",
    category: "Định kỳ hằng năm",
    trainerRole: "Phạm Thu Hương (HSE)",
    monthDay: [1, 15],
    isMandatory: true,
    targetDepartments: [],
    isAnnualRecurring: true,
  },
  {
    baseCode: "TRN-002",
    title: "Phòng cháy chữa cháy & Thoát hiểm",
    description: "Thực hành sử dụng bình chữa cháy, vòi phun và quy trình sơ tán khẩn cấp tại nhà máy.",
    category: "Định kỳ hằng năm",
    trainerRole: "Đội PCCC Cơ sở",
    monthDay: [2, 10],
    isMandatory: true,
    targetDepartments: [],
    isAnnualRecurring: true,
  },
  {
    baseCode: "TRN-003",
    title: "Sử dụng trang bị bảo hộ cá nhân (PPE)",
    description: "Quy định mang kính bảo hộ, găng tay chống hóa chất, mặt nạ lọc hơi hữu cơ và giày bảo hộ.",
    category: "Định kỳ hằng năm",
    trainerRole: "Phạm Thu Hương (HSE)",
    monthDay: [3, 5],
    isMandatory: true,
    targetDepartments: ["Sản xuất", "Kho hóa chất", "QA/QC", "Kỹ thuật", "Bảo trì", "Đóng gói"],
    isAnnualRecurring: true,
  },
  {
    baseCode: "TRN-004",
    title: "Xử lý sự cố tràn đổ hóa chất",
    description: "Quy trình ứng phó nhanh, cô lập khu vực, sử dụng bộ Spill Kit và thu gom hóa chất tràn đổ.",
    category: "Định kỳ hằng năm",
    trainerRole: "Lê Minh Hoàng (HSE)",
    monthDay: [3, 25],
    isMandatory: true,
    targetDepartments: ["Kho hóa chất", "Sản xuất", "An toàn - HSE"],
    isAnnualRecurring: true,
  },
  {
    baseCode: "TRN-005",
    title: "Sơ cấp cứu tai nạn lao động & Bỏng hóa chất",
    description: "Kỹ năng rửa mắt khẩn cấp (Eyewash), sơ cứu bỏng hóa chất, hô hấp nhân tạo và băng bó.",
    category: "Định kỳ hằng năm",
    trainerRole: "Bộ phận Y tế Nhà máy",
    monthDay: [4, 12],
    isMandatory: true,
    targetDepartments: [],
    isAnnualRecurring: true,
  },
  {
    baseCode: "TRN-006",
    title: "An toàn điện & Khóa cô lập năng lượng (LOTO)",
    description: "Quy trình Lockout/Tagout khi sửa chữa, bảo dưỡng thiết bị điện và máy pha trộn.",
    category: "Định kỳ hằng năm",
    trainerRole: "Võ Quốc Bảo (Kỹ thuật)",
    monthDay: [5, 8],
    isMandatory: true,
    targetDepartments: ["Kỹ thuật", "Bảo trì", "Sản xuất"],
    isAnnualRecurring: true,
  },
  {
    baseCode: "TRN-007",
    title: "An toàn làm việc trên cao",
    description: "Kiểm tra dây đai an toàn toàn thân, giàn giáo và quy tắc làm việc trên cao > 2m.",
    category: "Định kỳ hằng năm",
    trainerRole: "Lê Minh Hoàng (HSE)",
    monthDay: [5, 22],
    isMandatory: true,
    targetDepartments: ["Bảo trì", "Kỹ thuật", "An toàn - HSE"],
    isAnnualRecurring: true,
  },
  {
    baseCode: "TRN-008",
    title: "An toàn làm việc trong không gian hạn chế",
    description: "Đo khí độc/oxy trước khi vào bồn chứa, cấp phép làm việc và phương án cứu hộ.",
    category: "Định kỳ hằng năm",
    trainerRole: "Lê Minh Hoàng (HSE)",
    monthDay: [6, 15],
    isMandatory: true,
    targetDepartments: ["Bảo trì", "Kỹ thuật", "An toàn - HSE"],
    isAnnualRecurring: true,
  },
  {
    baseCode: "TRN-009",
    title: "An toàn vận hành xe nâng & thiết bị nâng hạ",
    description: "Kiểm tra xe nâng đầu ca, giới hạn tải trọng, di chuyển pallet hóa chất an toàn trong kho.",
    category: "Định kỳ hằng năm",
    trainerRole: "Trung tâm Huấn luyện ATVSLĐ",
    monthDay: [7, 10],
    isMandatory: true,
    targetDepartments: ["Kho hóa chất", "Đóng gói", "Sản xuất"],
    isAnnualRecurring: true,
  },
  {
    baseCode: "TRN-010",
    title: "Vệ sinh công nghiệp, 5S & Quản lý chất thải nguy hại",
    description: "Phân loại rác thải dính hóa chất, thùng chứa chuẩn và duy trì 5S tại khu vực làm việc.",
    category: "Định kỳ hằng năm",
    trainerRole: "Phạm Thu Hương (HSE)",
    monthDay: [8, 5],
    isMandatory: true,
    targetDepartments: [],
    isAnnualRecurring: true,
  },
  // ── 5 khóa chuyên đề (không lặp lại theo năm – mỗi năm 1 lần chạy 1 lần) ──
  {
    baseCode: "TRN-011",
    title: "Đào tạo hội nhập nhân viên mới (Onboarding)",
    description: "Nội quy nhà máy, văn hóa an toàn SADESA và quy trình làm việc chuẩn.",
    category: "Hội nhập (Onboarding)",
    trainerRole: "Phòng Nhân sự",
    monthDay: [2, 20],
    isMandatory: false,
    targetDepartments: [],
    isAnnualRecurring: true, // cũng lặp vì mỗi năm có nhân viên mới
  },
  {
    baseCode: "TRN-012",
    title: "Đánh giá rủi ro an toàn công việc (JSA / Risk Assessment)",
    description: "Phương pháp nhận diện mối nguy và đánh giá rủi ro trước khi vận hành quy trình mới.",
    category: "Chuyên đề HSE",
    trainerRole: "Phạm Thu Hương (HSE)",
    monthDay: [4, 25],
    isMandatory: false,
    targetDepartments: ["An toàn - HSE", "Kỹ thuật", "Sản xuất", "QA/QC"],
    isAnnualRecurring: false,
  },
  {
    baseCode: "TRN-013",
    title: "Hệ thống quản lý môi trường ISO 14001:2015",
    description: "Nhận thức về khía cạnh môi trường, kiểm soát phát thải và tuân thủ pháp luật.",
    category: "Tiêu chuẩn ISO",
    trainerRole: "Ban ISO SADESA",
    monthDay: [6, 28],
    isMandatory: false,
    targetDepartments: [],
    isAnnualRecurring: false,
  },
  {
    baseCode: "TRN-014",
    title: "Kiểm soát chất lượng & Lấy mẫu hóa chất an toàn",
    description: "Quy trình lấy mẫu kiểm nghiệm tại phòng Lab QA/QC và xử lý mẫu lưu.",
    category: "Chuyên môn QA/QC",
    trainerRole: "Trần Thị Bích Ngọc",
    monthDay: [7, 24],
    isMandatory: true,
    targetDepartments: ["QA/QC", "Kho hóa chất"],
    isAnnualRecurring: false,
  },
  {
    baseCode: "TRN-015",
    title: "Bảo trì phòng ngừa máy pha trộn & đường ống hóa chất",
    description: "Kiểm tra van, gioăng phớt chống rò rỉ dung môi và bảo dưỡng định kỳ.",
    category: "Kỹ thuật - Bảo trì",
    trainerRole: "Võ Quốc Bảo",
    monthDay: [8, 22],
    isMandatory: true,
    targetDepartments: ["Bảo trì", "Kỹ thuật"],
    isAnnualRecurring: false,
  },
];

const SEED_YEARS = [2024, 2025, 2026];

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  // ── 1. Admin user ──────────────────────────────────────────────────────────
  const username = process.env.ADMIN_SEED_USERNAME ?? "admin";
  const email    = process.env.ADMIN_SEED_EMAIL    ?? "admin@sadesa.local";
  const envPass  = process.env.ADMIN_SEED_PASSWORD;
  if (process.env.NODE_ENV === "production" && (!envPass || envPass.length < 12)) {
    throw new Error(
      "ADMIN_SEED_PASSWORD must be set (min 12 characters) when running seed in production.",
    );
  }
  const password = envPass ?? "ChangeMe123!";

  let admin = await prisma.adminUser.findFirst({
    where: { OR: [{ username }, { email }] },
  });
  if (!admin) {
    const passwordHash = await bcrypt.hash(password, 12);
    admin = await prisma.adminUser.create({
      data: { username, email, passwordHash, role: "SUPER_ADMIN", isActive: true },
    });
    console.log(`✅ Created admin: ${admin.username} (${admin.email})`);
  } else {
    console.log(`ℹ️  Admin exists: ${admin.username}`);
  }

  // ── System setting ─────────────────────────────────────────────────────────
  await prisma.systemSetting.upsert({
    where: { key: "PUBLIC_PORTAL_URL" },
    update: {},
    create: { key: "PUBLIC_PORTAL_URL", value: env.PUBLIC_PORTAL_URL, updatedById: admin.id },
  });

  // ── 2. 200 hóa chất ────────────────────────────────────────────────────────
  const chemList = buildChemicals();
  let chemCreated = 0;
  for (const c of chemList) {
    const existing = await prisma.chemical.findUnique({ where: { chemicalCode: c.code } });
    if (!existing) {
      await prisma.chemical.create({
        data: {
          chemicalCode: c.code,
          chemicalName: c.name,
          description:  c.description,
          isActive:     true,
          createdById:  admin.id,
          updatedById:  admin.id,
        },
      });
      chemCreated++;
    }
  }
  console.log(`✅ Chemicals: ${chemCreated} created, ${chemList.length - chemCreated} already existed (total ${chemList.length}).`);

  // ── 3. 100 nhân viên ───────────────────────────────────────────────────────
  const mockEmployees = Array.from({ length: 100 }, (_, idx) => {
    const num = idx + 1;
    return {
      employeeCode: `NV-${String(num).padStart(3, "0")}`,
      fullName: `${pick(LAST_NAMES, idx * 3 + 1)} ${pick(MID_NAMES, idx * 5 + 2)} ${pick(FIRST_NAMES, idx * 7 + 3)}`,
      dateOfBirth: dateOf(1986 + (idx % 17), (idx % 12) + 1, ((idx * 3) % 28) + 1),
      department:  DEPARTMENTS[idx % DEPARTMENTS.length],
      // Trải dài từ 2022 → 2026 để có cả nhân viên cũ và mới
      onboardDate: dateOf(2022 + (idx % 5), ((idx * 2) % 12) + 1, ((idx * 5) % 28) + 1),
    };
  });

  await prisma.employee.createMany({
    data: mockEmployees.map((e) => ({
      ...e,
      isActive:    true,
      createdById: admin.id,
      updatedById: admin.id,
    })),
    skipDuplicates: true,
  });

  const seededEmployees = await prisma.employee.findMany({
    where: { employeeCode: { in: mockEmployees.map((e) => e.employeeCode) } },
    select: { id: true, employeeCode: true, department: true, onboardDate: true },
  });
  const employeeMap = new Map(seededEmployees.map((e) => [e.employeeCode, e]));
  console.log(`✅ Employees: ${seededEmployees.length} ready.`);

  // ── 4. Khóa học – 15 loại × 3 năm (các khóa lặp lại) ─────────────────────
  // Mỗi năm: 10 khóa lặp lại (TRN-001..010, TRN-011) + 5 khóa chuyên đề
  // Khóa lặp lại: courseCode = "TRN-001-2024", "TRN-001-2025", ...
  // Khóa không lặp: courseCode = "TRN-012", "TRN-013", ... (chạy 1 lần trong 2024)

  interface CourseRow {
    id:                string;
    courseCode:        string;
    sessionDate:       Date | null;
    targetDepartments: string[];
    year:              number;
  }
  const seededCourseRows: CourseRow[] = [];

  for (const tpl of COURSE_TEMPLATES) {
    if (tpl.isAnnualRecurring) {
      // Tạo 1 row cho mỗi năm
      for (const year of SEED_YEARS) {
        const courseCode = `${tpl.baseCode}-${year}`;
        const sessionDate = dateOf(year, tpl.monthDay[0], tpl.monthDay[1]);
        const title = `${tpl.title} [${year}]`;
        const row = await prisma.trainingCourse.upsert({
          where: { courseCode },
          update: { title, sessionDate, updatedById: admin.id },
          create: {
            courseCode,
            title,
            description:       tpl.description,
            category:          tpl.category,
            trainer:           tpl.trainerRole,
            sessionDate,
            isMandatory:       tpl.isMandatory,
            targetDepartments: tpl.targetDepartments,
            isActive:          true,
            createdById:       admin.id,
            updatedById:       admin.id,
          },
        });
        seededCourseRows.push({
          id:                row.id,
          courseCode:        row.courseCode,
          sessionDate:       row.sessionDate,
          targetDepartments: row.targetDepartments,
          year,
        });
      }
    } else {
      // Chạy 1 lần duy nhất (năm 2024)
      const year = 2024;
      const courseCode = tpl.baseCode;
      const sessionDate = dateOf(year, tpl.monthDay[0], tpl.monthDay[1]);
      const row = await prisma.trainingCourse.upsert({
        where: { courseCode },
        update: { sessionDate, updatedById: admin.id },
        create: {
          courseCode,
          title:             tpl.title,
          description:       tpl.description,
          category:          tpl.category,
          trainer:           tpl.trainerRole,
          sessionDate,
          isMandatory:       tpl.isMandatory,
          targetDepartments: tpl.targetDepartments,
          isActive:          true,
          createdById:       admin.id,
          updatedById:       admin.id,
        },
      });
      seededCourseRows.push({
        id:                row.id,
        courseCode:        row.courseCode,
        sessionDate:       row.sessionDate,
        targetDepartments: row.targetDepartments,
        year,
      });
    }
  }
  console.log(`✅ Training courses: ${seededCourseRows.length} rows upserted.`);

  // ── 5. Training records – liên kết nhân viên ↔ khóa học ───────────────────
  // Mỗi nhân viên chỉ được tham gia khóa học sau ngày onboard của họ.
  // Tỷ lệ hoàn thành: 80% cho nhân viên cũ (onboard < năm khóa học),
  //                   40% cho nhân viên mới (onboard = năm khóa học).
  // Unique constraint: (employeeId, courseId) → dùng skipDuplicates.

  const recordPayloads: Array<{
    employeeId:  string;
    courseId:    string;
    completedAt: Date;
    notes:       string | null;
    recordedById: string;
  }> = [];

  for (let empIdx = 0; empIdx < mockEmployees.length; empIdx++) {
    const empInput = mockEmployees[empIdx];
    const emp = employeeMap.get(empInput.employeeCode);
    if (!emp) continue;

    const empOnboardYear = emp.onboardDate.getFullYear();

    for (let cIdx = 0; cIdx < seededCourseRows.length; cIdx++) {
      const course = seededCourseRows[cIdx];

      // Nhân viên chưa onboard thì chưa được học
      if (empOnboardYear > course.year) continue;

      // Kiểm tra phòng ban khớp
      const deptMatch =
        course.targetDepartments.length === 0 ||
        course.targetDepartments.includes(emp.department);
      if (!deptMatch) continue;

      // Tỷ lệ hoàn thành xác định (deterministic)
      const isNewHire = empOnboardYear === course.year;
      const hash = (empIdx * 31 + cIdx * 17) % 10;
      const threshold = isNewHire ? 4 : 8; // 40% vs 80%
      if (hash >= threshold) continue;

      recordPayloads.push({
        employeeId:   emp.id,
        courseId:     course.id,
        completedAt:  course.sessionDate ?? dateOf(course.year, 6, 1),
        notes:        empIdx % 7 === 0 ? "Đạt yêu cầu, điểm 95/100" : null,
        recordedById: admin.id,
      });
    }
  }

  // Insert theo batch 500 để tránh quá tải
  const BATCH = 500;
  let inserted = 0;
  for (let i = 0; i < recordPayloads.length; i += BATCH) {
    const slice = recordPayloads.slice(i, i + BATCH);
    await prisma.trainingRecord.createMany({ data: slice, skipDuplicates: true });
    inserted += slice.length;
  }
  console.log(`✅ Training records: ${inserted} completion records seeded.`);

  // ── Summary ────────────────────────────────────────────────────────────────
  console.log("\n📊 Seed Summary:");
  console.log(`   Admin users    : 1`);
  console.log(`   Chemicals      : ${chemList.length}`);
  console.log(`   Employees      : ${seededEmployees.length}`);
  console.log(`   Training courses (rows): ${seededCourseRows.length} (11 annual×3yr + 4 one-time = 37 rows)`);
  console.log(`   Training records: ~${inserted}`);
}

main()
  .catch((err) => {
    console.error("❌ Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
