import ExcelJS from 'exceljs';
import type {
  CreateEmployeeInput,
  EmployeeGender,
} from '../../../../handlers/employee.handler';
import { parseCsv } from '../../../../tools/parse-csv.tool';

/** Letters A–Z then digits 0–9 only; max 9 (e.g. A91, M003). */
export const FOCAL_NO_PATTERN = /^[A-Z]+[0-9]+$/;
export const FOCAL_NO_MAX_LENGTH = 9;
/** Letter prefix for employees with no township (head office). */
export const HEAD_OFFICE_FOCAL_PREFIX = 'HO';

export const EMPLOYEE_GENDERS = ['MALE', 'FEMALE', 'OTHER'] as const;

export const EMPLOYEE_IMPORT_COLUMNS = [
  'displayName',
  'title',
  'focalNo',
  'gender',
  'townshipName',
  'position',
  'experience',
  'email',
  'phone',
  'hireDate',
  'endDate',
  'remark',
] as const;

export type EmployeeImportColumn = (typeof EMPLOYEE_IMPORT_COLUMNS)[number];

export type EmployeeImportFieldErrors = Partial<
  Record<EmployeeImportColumn, string>
>;

export type EmployeeImportRow = {
  key: string;
  displayName: string;
  title: string;
  focalNo: string;
  gender: string;
  townshipName: string;
  position: string;
  experience: string;
  email: string;
  phone: string;
  hireDate: string;
  endDate: string;
  remark: string;
  errors: EmployeeImportFieldErrors;
  /** Server / import-time error not tied to a single field. */
  importError?: string | null;
};

export type EmployeeImportValidity = 'valid' | 'invalid';

const HEADER_ALIASES: Record<string, EmployeeImportColumn> = {
  displayname: 'displayName',
  name: 'displayName',
  display_name: 'displayName',
  title: 'title',
  title_name: 'title',
  titlename: 'title',
  focalno: 'focalNo',
  focal_no: 'focalNo',
  focal: 'focalNo',
  gender: 'gender',
  sex: 'gender',
  townshipname: 'townshipName',
  township_name: 'townshipName',
  township: 'townshipName',
  position: 'position',
  job: 'position',
  job_title: 'position',
  experience: 'experience',
  exp: 'experience',
  email: 'email',
  phone: 'phone',
  hiredate: 'hireDate',
  hire_date: 'hireDate',
  enddate: 'endDate',
  end_date: 'endDate',
  remark: 'remark',
  remarks: 'remark',
};

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const GENDER_ALIASES: Record<string, EmployeeGender> = {
  MALE: 'MALE',
  M: 'MALE',
  MAN: 'MALE',
  FEMALE: 'FEMALE',
  F: 'FEMALE',
  WOMAN: 'FEMALE',
  OTHER: 'OTHER',
  O: 'OTHER',
  UNKNOWN: 'OTHER',
};

export type EmployeeImportMessages = {
  displayNameRequired: string;
  focalNoRequired: string;
  focalNoPattern: string;
  focalNoMaxLength: string;
  focalNoDuplicateFile: string;
  /** Used only when import-time DB check finds conflicts (cell highlight). */
  focalNoDuplicateDb: string;
  /** Empty township → focal must start with HO. */
  focalNoHeadOfficePrefix: string;
  genderRequired: string;
  genderInvalid: string;
  townshipNameRequired: string;
  positionRequired: string;
  experienceRequired: string;
  emailInvalid: string;
  dateInvalid: string;
};

export function normalizeFocalNo(value: string) {
  return value.trim().toUpperCase();
}

export function focalNoLetterPrefix(focalNo: string) {
  const match = normalizeFocalNo(focalNo).match(/^([A-Z]+)/);
  return match?.[1] ?? '';
}

export function parseEmployeeGender(value: string): EmployeeGender | null {
  const key = value.trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (!key) {
    return null;
  }
  return GENDER_ALIASES[key] ?? null;
}

export function resolveImportHeader(header: string): EmployeeImportColumn | null {
  const key = header.trim().toLowerCase().replace(/[\s-]+/g, '_');
  return HEADER_ALIASES[key] ?? null;
}

export function parseEmployeeImportCsv(text: string): EmployeeImportRow[] {
  const { headers, rows } = parseCsv(text);
  const columnMap = new Map<number, EmployeeImportColumn>();

  headers.forEach((header, index) => {
    const column = resolveImportHeader(header);
    if (column) {
      columnMap.set(index, column);
    }
  });

  if (columnMap.size === 0) {
    throw new Error('NO_KNOWN_COLUMNS');
  }

  return rows.map((raw, index) => {
    const mapped: Partial<Record<EmployeeImportColumn, string>> = {};
    columnMap.forEach((column, colIndex) => {
      const header = headers[colIndex];
      mapped[column] = (raw[header] ?? '').trim();
    });

    return {
      key: `row-${index + 1}-${Date.now()}`,
      displayName: mapped.displayName ?? '',
      title: mapped.title ?? '',
      focalNo: mapped.focalNo ?? '',
      gender: mapped.gender ?? '',
      townshipName: mapped.townshipName ?? '',
      position: mapped.position ?? '',
      experience: mapped.experience ?? '',
      email: mapped.email ?? '',
      phone: mapped.phone ?? '',
      hireDate: mapped.hireDate ?? '',
      endDate: mapped.endDate ?? '',
      remark: mapped.remark ?? '',
      errors: {},
      importError: null,
    };
  });
}

export function validateEmployeeImportRows(
  rows: EmployeeImportRow[],
  messages: EmployeeImportMessages,
  /** Optional: set only after import-time DB check finds conflicts. */
  existingFocalNos: Set<string> = new Set(),
): EmployeeImportRow[] {
  const focalCounts = new Map<string, number>();
  for (const row of rows) {
    const focalNo = normalizeFocalNo(row.focalNo);
    if (!focalNo) {
      continue;
    }
    focalCounts.set(focalNo, (focalCounts.get(focalNo) ?? 0) + 1);
  }

  return rows.map((row) => {
    const errors: EmployeeImportFieldErrors = {};
    const displayName = row.displayName.trim();
    const title = row.title.trim();
    const focalNo = normalizeFocalNo(row.focalNo);
    const genderRaw = row.gender.trim();
    const gender = parseEmployeeGender(genderRaw);
    const townshipName = row.townshipName.trim();
    const position = row.position.trim();
    const experience = row.experience.trim();
    const email = row.email.trim();
    const hireDate = row.hireDate.trim();
    const endDate = row.endDate.trim();

    if (!displayName) {
      errors.displayName = messages.displayNameRequired;
    }

    // Focal: required/format → local file duplicates. DB duplicates only when
    // `existingFocalNos` is passed (import-time check).
    if (!focalNo) {
      errors.focalNo = messages.focalNoRequired;
    } else if (focalNo.length > FOCAL_NO_MAX_LENGTH) {
      errors.focalNo = messages.focalNoMaxLength;
    } else if (!FOCAL_NO_PATTERN.test(focalNo)) {
      errors.focalNo = messages.focalNoPattern;
    } else if (
      !townshipName &&
      focalNoLetterPrefix(focalNo) !== HEAD_OFFICE_FOCAL_PREFIX
    ) {
      errors.focalNo = messages.focalNoHeadOfficePrefix;
    } else if ((focalCounts.get(focalNo) ?? 0) > 1) {
      errors.focalNo = messages.focalNoDuplicateFile;
    } else if (existingFocalNos.has(focalNo)) {
      errors.focalNo = messages.focalNoDuplicateDb;
    }

    if (!genderRaw) {
      errors.gender = messages.genderRequired;
    } else if (!gender) {
      errors.gender = messages.genderInvalid;
    }

    if (!position) {
      errors.position = messages.positionRequired;
    }
    if (!experience) {
      errors.experience = messages.experienceRequired;
    }

    if (email && !EMAIL_PATTERN.test(email)) {
      errors.email = messages.emailInvalid;
    }
    if (hireDate && !DATE_PATTERN.test(hireDate)) {
      errors.hireDate = messages.dateInvalid;
    }
    if (endDate && !DATE_PATTERN.test(endDate)) {
      errors.endDate = messages.dateInvalid;
    }

    return {
      ...row,
      displayName,
      title,
      focalNo,
      gender: gender ?? genderRaw.toUpperCase(),
      townshipName,
      position,
      experience,
      email,
      phone: row.phone.trim(),
      hireDate,
      endDate,
      remark: row.remark.trim(),
      errors,
    };
  });
}

export function isEmployeeImportRowValid(row: EmployeeImportRow) {
  return Object.keys(row.errors).length === 0 && !row.importError;
}

export function toCreateEmployeeInput(row: EmployeeImportRow): CreateEmployeeInput {
  const gender = parseEmployeeGender(row.gender);
  if (!gender) {
    throw new Error('gender is required');
  }
  return {
    displayName: row.displayName.trim(),
    titleName: row.title.trim() || null,
    focalNo: normalizeFocalNo(row.focalNo),
    gender,
    townshipName: row.townshipName.trim() || null,
    positionName: row.position.trim(),
    experience: row.experience.trim(),
    email: row.email.trim() || null,
    phone: row.phone.trim() || null,
    hireDate: row.hireDate.trim() || null,
    endDate: row.endDate.trim() || null,
    remark: row.remark.trim() || null,
  };
}

export const EMPLOYEE_IMPORT_TEMPLATE_CSV = [
  'displayName,title,focalNo,gender,townshipName,position,experience,email,phone,hireDate,endDate,remark',
  'Example Name,U,A91,MALE,Yangon,Coordinator,3 years,name@example.com,0912345678,2024-01-15,,',
].join('\n');

const TEMPLATE_LIST_SHEET = '_lists';
/** Data rows (excluding header) that get dropdown validation. */
const TEMPLATE_VALIDATED_ROWS = 500;

function listRangeFormula(columnLetter: string, count: number) {
  const end = Math.max(1, count);
  return `${TEMPLATE_LIST_SHEET}!$${columnLetter}$1:$${columnLetter}$${end}`;
}

function applyListValidation(
  cell: ExcelJS.Cell,
  formula: string,
  options?: { allowBlank?: boolean },
) {
  cell.dataValidation = {
    type: 'list',
    allowBlank: options?.allowBlank ?? true,
    formulae: [formula],
    showErrorMessage: true,
    errorStyle: 'warning',
    errorTitle: 'Invalid value',
    error: 'Please select a value from the list.',
    showDropDown: false,
  };
}

export async function downloadEmployeeImportTemplate(options: {
  titleNames: string[];
  townshipNames: string[];
  positionNames: string[];
  filename?: string;
}): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Employees');
  const lists = workbook.addWorksheet(TEMPLATE_LIST_SHEET);

  const titleNames = options.titleNames
    .map((name) => name.trim())
    .filter(Boolean);
  const townshipNames = options.townshipNames
    .map((name) => name.trim())
    .filter(Boolean);
  const positionNames = options.positionNames
    .map((name) => name.trim())
    .filter(Boolean);

  // A gender · B title · C township · D position
  EMPLOYEE_GENDERS.forEach((gender, index) => {
    lists.getCell(index + 1, 1).value = gender;
  });
  titleNames.forEach((name, index) => {
    lists.getCell(index + 1, 2).value = name;
  });
  townshipNames.forEach((name, index) => {
    lists.getCell(index + 1, 3).value = name;
  });
  positionNames.forEach((name, index) => {
    lists.getCell(index + 1, 4).value = name;
  });
  lists.state = 'veryHidden';

  const headers = [...EMPLOYEE_IMPORT_COLUMNS];
  const headerRow = sheet.addRow(headers);
  headerRow.eachCell((cell) => {
    cell.font = { bold: true };
  });

  const sampleTitle = titleNames[0] ?? '';
  const sampleTownship = townshipNames[0] ?? '';
  const samplePosition = positionNames[0] ?? '';
  sheet.addRow([
    'Example Name',
    sampleTitle,
    'A91',
    'MALE',
    sampleTownship,
    samplePosition,
    '3 years',
    'name@example.com',
    '0912345678',
    '2024-01-15',
    '',
    '',
  ]);

  sheet.columns = [
    { width: 22 },
    { width: 12 },
    { width: 12 },
    { width: 12 },
    { width: 20 },
    { width: 22 },
    { width: 14 },
    { width: 24 },
    { width: 14 },
    { width: 12 },
    { width: 12 },
    { width: 20 },
  ];

  const genderFormula = listRangeFormula('A', EMPLOYEE_GENDERS.length);
  const titleFormula = listRangeFormula('B', titleNames.length);
  const townshipFormula = listRangeFormula('C', townshipNames.length);
  const positionFormula = listRangeFormula('D', positionNames.length);

  for (let rowIndex = 2; rowIndex <= TEMPLATE_VALIDATED_ROWS + 1; rowIndex += 1) {
    applyListValidation(sheet.getCell(rowIndex, 2), titleFormula, {
      allowBlank: true,
    });
    applyListValidation(sheet.getCell(rowIndex, 4), genderFormula, {
      allowBlank: false,
    });
    applyListValidation(sheet.getCell(rowIndex, 5), townshipFormula, {
      allowBlank: true,
    });
    applyListValidation(sheet.getCell(rowIndex, 6), positionFormula, {
      allowBlank: false,
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  const filename = options.filename ?? 'employee-import-template.xlsx';
  anchor.download = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  anchor.click();
  URL.revokeObjectURL(url);
}
