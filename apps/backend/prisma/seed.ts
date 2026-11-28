import fs from "node:fs/promises";
import path from "node:path";
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma.js";
import { env } from "../src/config/env.js";
import {
  computeSha256,
  generateStorageKey,
  storageService,
} from "../src/services/storage.service.js";

async function main() {
  const username = process.env.ADMIN_SEED_USERNAME || "admin";
  const email = process.env.ADMIN_SEED_EMAIL || "admin@sadesa.local";
  const password = process.env.ADMIN_SEED_PASSWORD || "ChangeMe123!";

  let admin = await prisma.adminUser.findFirst({
    where: { OR: [{ username }, { email }] },
  });

  if (!admin) {
    const passwordHash = await bcrypt.hash(password, 12);
    admin = await prisma.adminUser.create({
      data: {
        username,
        email,
        passwordHash,
        role: "SUPER_ADMIN",
        isActive: true,
      },
    });
    console.log(
      `✅ Created initial admin user: ${admin.username} (${admin.email})`,
    );
  } else {
    console.log(`ℹ️  Admin user already exists: ${admin.username}`);
  }

  // Ensure default PUBLIC_PORTAL_URL setting exists
  await prisma.systemSetting.upsert({
    where: { key: "PUBLIC_PORTAL_URL" },
    update: {},
    create: {
      key: "PUBLIC_PORTAL_URL",
      value: env.PUBLIC_PORTAL_URL,
      updatedById: admin.id,
    },
  });

  // Seed SADE WHITE TP (4436) if source PDFs are present
  const rootDir = path.resolve(process.cwd(), "../..");
  const enPdfPath = path.join(rootDir, "4436 - SADE WHITE TP eng 04_11_24.pdf");
  const viPdfPath = path.join(
    rootDir,
    "storage/samples/4436-SADE-WHITE-TP-vi-04_11_24.pdf",
  );

  let chemical = await prisma.chemical.findUnique({
    where: { chemicalCode: "4436" },
  });

  if (!chemical) {
    chemical = await prisma.chemical.create({
      data: {
        chemicalCode: "4436",
        chemicalName: "SADE WHITE TP",
        description:
          "Water-based finish coating for leather (SADESA Thailand Ltd.).",
        isActive: true,
        createdById: admin.id,
        updatedById: admin.id,
      },
    });
    console.log("✅ Created sample chemical: SADE WHITE TP (4436)");
  }

  const samples: Array<{
    lang: "EN" | "VI";
    filePath: string;
    origName: string;
  }> = [
    {
      lang: "EN",
      filePath: enPdfPath,
      origName: "4436 - SADE WHITE TP eng 04_11_24.pdf",
    },
    {
      lang: "VI",
      filePath: viPdfPath,
      origName: "4436 - MSDS SADE WHITE TP vi 04_11_24.pdf",
    },
  ];

  for (const sample of samples) {
    const existingDoc = await prisma.chemicalDocument.findFirst({
      where: {
        chemicalId: chemical.id,
        language: sample.lang,
        isCurrent: true,
      },
    });

    if (existingDoc) {
      console.log(`ℹ️  Current ${sample.lang} MSDS for 4436 already seeded.`);
      continue;
    }

    try {
      const buffer = await fs.readFile(sample.filePath);
      const storageKey = generateStorageKey(chemical.id, sample.lang);
      const checksum = computeSha256(buffer);

      await storageService.upload({
        buffer,
        storageKey,
        mimeType: "application/pdf",
      });

      await prisma.chemicalDocument.create({
        data: {
          chemicalId: chemical.id,
          language: sample.lang,
          version: "3",
          revisionDate: new Date("2024-11-04T00:00:00.000Z"),
          originalFileName: sample.origName,
          storageKey,
          fileSize: buffer.length,
          mimeType: "application/pdf",
          checksum,
          isCurrent: true,
          status: "ACTIVE",
          notes:
            "Initial imported MSDS document (Revision 04/11/2024, Version 3)",
          uploadedById: admin.id,
        },
      });
      console.log(
        `✅ Imported ${sample.lang} MSDS v3 for SADE WHITE TP (4436)`,
      );
    } catch (err) {
      console.warn(
        `⚠️  Skipped ${sample.lang} sample (${sample.filePath}):`,
        (err as Error).message,
      );
    }
  }

  // --- Seed 100 Vietnamese Mock Employees & 18 Training Courses (10 Annual Recurring + 8 Specialized) ---
  const lastNames = [
    "Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Huỳnh", "Phan", "Vũ",
    "Võ", "Đặng", "Bùi", "Đỗ", "Hồ", "Ngô", "Dương", "Lý",
  ];
  const middleNames = [
    "Văn", "Thị", "Minh", "Thu", "Quốc", "Ngọc",
    "Đức", "Thanh", "Hữu", "Bảo", "Gia", "Khánh",
  ];
  const firstNames = [
    "An", "Bình", "Châu", "Dũng", "Đạt", "Hà", "Hải", "Hằng",
    "Hiếu", "Hoàng", "Hùng", "Hương", "Khang", "Khoa", "Linh", "Long",
    "Mai", "Minh", "Nam", "Ngân", "Ngọc", "Nhung", "Phong", "Phúc",
    "Phương", "Quân", "Quỳnh", "Sơn", "Tâm", "Thảo", "Thắng", "Thịnh",
    "Thủy", "Trang", "Trung", "Tú", "Tuấn", "Tùng", "Vy", "Yến",
  ];
  const departments = [
    "Sản xuất",
    "QA/QC",
    "Kho hóa chất",
    "An toàn - HSE",
    "Kỹ thuật",
    "Bảo trì",
    "Đóng gói",
  ];

  const mockEmployees = Array.from({ length: 100 }, (_, idx) => {
    const num = idx + 1;
    const employeeCode = `NV-${String(num).padStart(3, "0")}`;
    const last = lastNames[(idx * 3 + 1) % lastNames.length];
    const mid = middleNames[(idx * 5 + 2) % middleNames.length];
    const first = firstNames[(idx * 7 + 3) % firstNames.length];
    const department = departments[idx % departments.length];

    const birthYear = 1986 + (idx % 17);
    const birthMonth = String((idx % 12) + 1).padStart(2, "0");
    const birthDay = String(((idx * 3) % 28) + 1).padStart(2, "0");

    const onboardYear = 2020 + (idx % 7); // 2020..2026
    const onboardMonth = String(((idx * 2) % 12) + 1).padStart(2, "0");
    const onboardDay = String(((idx * 5) % 28) + 1).padStart(2, "0");

    return {
      employeeCode,
      fullName: `${last} ${mid} ${first}`,
      dateOfBirth: `${birthYear}-${birthMonth}-${birthDay}`,
      department,
      onboardDate: `${onboardYear}-${onboardMonth}-${onboardDay}`,
    };
  });

  await prisma.employee.createMany({
    data: mockEmployees.map((emp) => ({
      employeeCode: emp.employeeCode,
      fullName: emp.fullName,
      dateOfBirth: new Date(emp.dateOfBirth),
      department: emp.department,
      onboardDate: new Date(emp.onboardDate),
      isActive: true,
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
  console.log(`✅ Seeded ${mockEmployees.length} Vietnamese mock employees.`);

  // 18 courses in 1 year (2026): 10 annual recurring + 8 specialized/onboarding
  const mockCourses = [
    // --- 10 khóa đào tạo định kỳ lặp lại hằng năm ---
    {
      courseCode: "TRN-001",
      title: "An toàn hóa chất cơ bản (MSDS & GHS) [Định kỳ hằng năm]",
      description:
        "Đọc hiểu phiếu an toàn hóa chất MSDS, nhận biết nhãn cảnh báo GHS và quy tắc lưu trữ an toàn.",
      category: "Định kỳ hằng năm",
      trainer: "Phạm Thu Hương (HSE)",
      sessionDate: "2026-01-15",
      isMandatory: true,
      targetDepartments: [] as string[],
    },
    {
      courseCode: "TRN-002",
      title: "Phòng cháy chữa cháy & Thoát hiểm [Định kỳ hằng năm]",
      description:
        "Thực hành sử dụng bình chữa cháy, vòi phun và quy trình sơ tán khẩn cấp tại nhà máy.",
      category: "Định kỳ hằng năm",
      trainer: "Đội PCCC Cơ sở",
      sessionDate: "2026-02-10",
      isMandatory: true,
      targetDepartments: [] as string[],
    },
    {
      courseCode: "TRN-003",
      title: "Sử dụng trang bị bảo hộ cá nhân (PPE) [Định kỳ hằng năm]",
      description:
        "Quy định mang kính bảo hộ, găng tay chống hóa chất, mặt nạ lọc hơi hữu cơ và giày bảo hộ.",
      category: "Định kỳ hằng năm",
      trainer: "Phạm Thu Hương (HSE)",
      sessionDate: "2026-03-05",
      isMandatory: true,
      targetDepartments: ["Sản xuất", "Kho hóa chất", "QA/QC", "Kỹ thuật", "Bảo trì", "Đóng gói"],
    },
    {
      courseCode: "TRN-004",
      title: "Xử lý sự cố tràn đổ hóa chất [Định kỳ hằng năm]",
      description:
        "Quy trình ứng phó nhanh, cô lập khu vực, sử dụng bộ Spill Kit và thu gom hóa chất tràn đổ.",
      category: "Định kỳ hằng năm",
      trainer: "Lê Minh Hoàng (HSE)",
      sessionDate: "2026-03-25",
      isMandatory: true,
      targetDepartments: ["Kho hóa chất", "Sản xuất", "An toàn - HSE"],
    },
    {
      courseCode: "TRN-005",
      title: "Sơ cấp cứu tai nạn lao động & Bỏng hóa chất [Định kỳ hằng năm]",
      description:
        "Kỹ năng rửa mắt khẩn cấp (Eyewash), sơ cứu bỏng hóa chất, hô hấp nhân tạo và băng bó.",
      category: "Định kỳ hằng năm",
      trainer: "Bộ phận Y tế Nhà máy",
      sessionDate: "2026-04-12",
      isMandatory: true,
      targetDepartments: [] as string[],
    },
    {
      courseCode: "TRN-006",
      title: "An toàn điện & Khóa cô lập năng lượng (LOTO) [Định kỳ hằng năm]",
      description:
        "Quy trình Lockout/Tagout khi sửa chữa, bảo dưỡng thiết bị điện và máy pha trộn.",
      category: "Định kỳ hằng năm",
      trainer: "Võ Quốc Bảo (Kỹ thuật)",
      sessionDate: "2026-05-08",
      isMandatory: true,
      targetDepartments: ["Kỹ thuật", "Bảo trì", "Sản xuất"],
    },
    {
      courseCode: "TRN-007",
      title: "An toàn làm việc trên cao [Định kỳ hằng năm]",
      description:
        "Kiểm tra dây đai an toàn toàn thân, giàn giáo và quy tắc làm việc trên cao > 2m.",
      category: "Định kỳ hằng năm",
      trainer: "Lê Minh Hoàng (HSE)",
      sessionDate: "2026-05-22",
      isMandatory: true,
      targetDepartments: ["Bảo trì", "Kỹ thuật", "An toàn - HSE"],
    },
    {
      courseCode: "TRN-008",
      title: "An toàn làm việc trong không gian hạn chế [Định kỳ hằng năm]",
      description:
        "Đo khí độc/oxy trước khi vào bồn chứa, cấp phép làm việc và phương án cứu hộ.",
      category: "Định kỳ hằng năm",
      trainer: "Lê Minh Hoàng (HSE)",
      sessionDate: "2026-06-15",
      isMandatory: true,
      targetDepartments: ["Bảo trì", "Kỹ thuật", "An toàn - HSE"],
    },
    {
      courseCode: "TRN-009",
      title: "An toàn vận hành xe nâng & thiết bị nâng hạ [Định kỳ hằng năm]",
      description:
        "Kiểm tra xe nâng đầu ca, giới hạn tải trọng, di chuyển pallet hóa chất an toàn trong kho.",
      category: "Định kỳ hằng năm",
      trainer: "Trung tâm Huấn luyện ATVSLĐ",
      sessionDate: "2026-07-10",
      isMandatory: true,
      targetDepartments: ["Kho hóa chất", "Đóng gói", "Sản xuất"],
    },
    {
      courseCode: "TRN-010",
      title: "Vệ sinh công nghiệp, 5S & Quản lý chất thải nguy hại [Định kỳ hằng năm]",
      description:
        "Phân loại rác thải dính hóa chất, thùng chứa chuẩn và duy trì 5S tại khu vực làm việc.",
      category: "Định kỳ hằng năm",
      trainer: "Phạm Thu Hương (HSE)",
      sessionDate: "2026-08-05",
      isMandatory: true,
      targetDepartments: [] as string[],
    },

    // --- 8 khóa đào tạo chuyên đề / hội nhập bổ sung trong năm ---
    {
      courseCode: "TRN-011",
      title: "Đào tạo hội nhập nhân viên mới (Onboarding Q1/2026)",
      description: "Nội quy nhà máy, văn hóa an toàn SADESA và quy trình làm việc chuẩn.",
      category: "Hội nhập (Onboarding)",
      trainer: "Phòng Nhân sự",
      sessionDate: "2026-02-20",
      isMandatory: false,
      targetDepartments: [] as string[],
    },
    {
      courseCode: "TRN-012",
      title: "Đánh giá rủi ro an toàn công việc (JSA / Risk Assessment)",
      description: "Phương pháp nhận diện mối nguy và đánh giá rủi ro trước khi vận hành quy trình mới.",
      category: "Chuyên đề HSE",
      trainer: "Phạm Thu Hương (HSE)",
      sessionDate: "2026-04-25",
      isMandatory: false,
      targetDepartments: ["An toàn - HSE", "Kỹ thuật", "Sản xuất", "QA/QC"],
    },
    {
      courseCode: "TRN-013",
      title: "Hệ thống quản lý môi trường ISO 14001:2015",
      description: "Nhận thức về khía cạnh môi trường, kiểm soát phát thải và tuân thủ pháp luật.",
      category: "Tiêu chuẩn ISO",
      trainer: "Ban ISO SADESA",
      sessionDate: "2026-06-28",
      isMandatory: false,
      targetDepartments: [] as string[],
    },
    {
      courseCode: "TRN-014",
      title: "Kiểm soát chất lượng & Lấy mẫu hóa chất an toàn",
      description: "Quy trình lấy mẫu kiểm nghiệm tại phòng Lab QA/QC và xử lý mẫu lưu.",
      category: "Chuyên môn QA/QC",
      trainer: "Trần Thị Bích Ngọc",
      sessionDate: "2026-07-24",
      isMandatory: true,
      targetDepartments: ["QA/QC", "Kho hóa chất"],
    },
    {
      courseCode: "TRN-015",
      title: "Bảo trì phòng ngừa máy pha trộn & đường ống hóa chất",
      description: "Kiểm tra van, gioăng phớt chống rò rỉ dung môi và bảo dưỡng định kỳ.",
      category: "Kỹ thuật - Bảo trì",
      trainer: "Võ Quốc Bảo",
      sessionDate: "2026-08-22",
      isMandatory: true,
      targetDepartments: ["Bảo trì", "Kỹ thuật"],
    },
    {
      courseCode: "TRN-016",
      title: "An toàn đóng gói, dán nhãn & vận chuyển hàng nguy hiểm",
      description: "Quy cách đóng thùng, niêm phong, dán tem cảnh báo GHS trước khi xuất kho.",
      category: "Kho & Đóng gói",
      trainer: "Lê Minh Hoàng",
      sessionDate: "2026-09-18",
      isMandatory: true,
      targetDepartments: ["Đóng gói", "Kho hóa chất"],
    },
    {
      courseCode: "TRN-017",
      title: "Diễn tập ứng phó khẩn cấp toàn nhà máy (Đợt 2/2026)",
      description: "Diễn tập tổng hợp kịch bản cháy nổ kết hợp rò rỉ hóa chất tại xưởng.",
      category: "Diễn tập",
      trainer: "Ban Chỉ huy PCCC & HSE",
      sessionDate: "2026-10-15",
      isMandatory: true,
      targetDepartments: [] as string[],
    },
    {
      courseCode: "TRN-018",
      title: "Đào tạo hội nhập nhân viên mới (Onboarding Q4/2026)",
      description: "Nội quy nhà máy, văn hóa an toàn SADESA dành cho nhân sự mới quý 4.",
      category: "Hội nhập (Onboarding)",
      trainer: "Phòng Nhân sự",
      sessionDate: "2026-11-05",
      isMandatory: false,
      targetDepartments: [] as string[],
    },
  ];

  const seededCourses: Array<{
    id: string;
    courseCode: string;
    sessionDate: Date | null;
    targetDepartments: string[];
  }> = [];

  for (const c of mockCourses) {
    const row = await prisma.trainingCourse.upsert({
      where: { courseCode: c.courseCode },
      update: {
        title: c.title,
        description: c.description,
        category: c.category,
        trainer: c.trainer,
        sessionDate: new Date(c.sessionDate),
        isMandatory: c.isMandatory,
        targetDepartments: c.targetDepartments,
      },
      create: {
        courseCode: c.courseCode,
        title: c.title,
        description: c.description,
        category: c.category,
        trainer: c.trainer,
        sessionDate: new Date(c.sessionDate),
        isMandatory: c.isMandatory,
        targetDepartments: c.targetDepartments,
        isActive: true,
        createdById: admin.id,
        updatedById: admin.id,
      },
    });
    seededCourses.push({
      id: row.id,
      courseCode: row.courseCode,
      sessionDate: row.sessionDate,
      targetDepartments: row.targetDepartments,
    });
  }
  console.log(`✅ Seeded ${mockCourses.length} training courses (10 annual recurring + 8 specialized).`);

  const recordRows: Array<{
    employeeId: string;
    courseId: string;
    completedAt: Date;
    notes: string | null;
    recordedById: string;
  }> = [];

  mockEmployees.forEach((empInput, empIdx) => {
    const emp = employeeMap.get(empInput.employeeCode);
    if (!emp) return;

    const isNewHire2026 = emp.onboardDate.getFullYear() >= 2026;
    seededCourses.forEach((course, courseIdx) => {
      const deptMatch =
        course.targetDepartments.length === 0 ||
        course.targetDepartments.includes(emp.department);
      if (!deptMatch) return;

      // Deterministic realistic completion rate:
      // Veteran staff (~80-90%), 2026 new hires (~30%)
      const hash = (empIdx * 31 + courseIdx * 17) % 10;
      const shouldComplete = isNewHire2026 ? hash < 3 : hash < 8;
      if (!shouldComplete) return;

      recordRows.push({
        employeeId: emp.id,
        courseId: course.id,
        completedAt: course.sessionDate ?? new Date("2026-06-01"),
        notes: courseIdx === 0 && empIdx % 5 === 0 ? "Đạt 95/100" : null,
        recordedById: admin.id,
      });
    });
  });

  if (recordRows.length > 0) {
    await prisma.trainingRecord.createMany({
      data: recordRows,
      skipDuplicates: true,
    });
  }
  console.log(`✅ Seeded ${recordRows.length} training completion records.`);
}

main()
  .catch((err) => {
    console.error("❌ Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
