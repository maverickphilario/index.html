import ExcelJS from 'exceljs';
import { BRISTOL_SCALE } from '../data/constants';
import {
  computeMedicalAnalyticsSummary,
  formatDateTimeID,
  formatLitersID,
  getColorClinicalAssessment,
  getDateOnlyID,
  getLocalDateKey,
  getTimeRangeID,
} from './digestiveLogic';
import type { BabRecord, LifestyleCheckin, TrackerStats, UserProfile } from '../types/tracker';

export interface ExportDigestiveExcelParams {
  records: BabRecord[];
  checkins: LifestyleCheckin[];
  profile: UserProfile;
  stats: TrackerStats;
  referenceDate: Date;
}

const FONT_FAMILY = 'Times New Roman';

const PALETTE = {
  ink: 'FF221811',
  mutedInk: 'FF5A483A',
  headerBg: 'FF3E2A1E',
  headerText: 'FFFFFFFF',
  titleBg: 'FFF2EBE0',
  sectionBg: 'FFE7DDD0',
  zebraBg: 'FFFAF7F2',
  white: 'FFFFFFFF',
  border: 'FFB8AA96',
  strongBorder: 'FF5C4636',
  idealBg: 'FFE5EFE5',
  idealText: 'FF254E2A',
  warnBg: 'FFFBF0D9',
  warnText: 'FF7A4B00',
  alertBg: 'FFF9E2E0',
  alertText: 'FF7F1D1D',
  neutralBg: 'FFF2EFEA',
  neutralText: 'FF4F463E',
};

const THIN_BORDER: Partial<ExcelJS.Border> = {
  style: 'thin',
  color: { argb: PALETTE.border },
};

const ALL_THIN_BORDERS: Partial<ExcelJS.Borders> = {
  top: THIN_BORDER,
  left: THIN_BORDER,
  bottom: THIN_BORDER,
  right: THIN_BORDER,
};

function makeFont(opts: Partial<ExcelJS.Font> = {}): Partial<ExcelJS.Font> {
  return {
    name: FONT_FAMILY,
    size: 10.5,
    color: { argb: PALETTE.ink },
    ...opts,
  };
}

function estimateRowHeight(texts: Array<{ text: string; colWidth: number }>, fontSize = 10.5, minHeight = 20): number {
  let maxLines = 1;
  const charsPerUnit = fontSize <= 9.5 ? 1.18 : fontSize <= 10.5 ? 1.05 : 0.92;
  for (const item of texts) {
    if (!item.text) continue;
    const effectiveChars = Math.max(8, Math.floor(item.colWidth * charsPerUnit));
    const paragraphs = String(item.text).split('\n');
    let lines = 0;
    for (const p of paragraphs) {
      lines += Math.max(1, Math.ceil(p.length / effectiveChars));
    }
    if (lines > maxLines) maxLines = lines;
  }
  const lineHeight = fontSize * 1.42;
  return Math.max(minHeight, Math.ceil(maxLines * lineHeight + 8));
}

function getStatusColors(statusLabel: string): { bg: string; text: string } {
  const s = (statusLabel || '').toLowerCase();
  if (s.includes('optimal') || s.includes('ideal') || s.includes('sangat baik') || s === 'normal') {
    return { bg: PALETTE.idealBg, text: PALETTE.idealText };
  }
  if (
    s.includes('evaluasi medis') ||
    s.includes('tanda bahaya') ||
    s.includes('diare') ||
    s.includes('tinggi') ||
    s.includes('perlu perhatian')
  ) {
    return { bg: PALETTE.alertBg, text: PALETTE.alertText };
  }
  if (
    s.includes('pemantauan') ||
    s.includes('sembelit') ||
    s.includes('sedang') ||
    s.includes('ditingkatkan') ||
    s.includes('agak lunak')
  ) {
    return { bg: PALETTE.warnBg, text: PALETTE.warnText };
  }
  if (s.includes('baik') || s.includes('rendah')) {
    return { bg: PALETTE.idealBg, text: PALETTE.idealText };
  }
  return { bg: PALETTE.neutralBg, text: PALETTE.neutralText };
}

function applyPrintSetup(ws: ExcelJS.Worksheet, orientation: 'portrait' | 'landscape' = 'portrait') {
  ws.pageSetup = {
    paperSize: 9, // A4
    orientation,
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: {
      left: 0.45,
      right: 0.45,
      top: 0.55,
      bottom: 0.55,
      header: 0.25,
      footer: 0.25,
    },
    horizontalCentered: true,
  };
  ws.headerFooter.oddFooter = '&C&"Times New Roman,Italic"&9Catatan BAB — Laporan Pemantauan Mandiri · Halaman &P dari &N';
  ws.views = [{ showGridLines: true }];
}

function styleRange(
  ws: ExcelJS.Worksheet,
  rowIdx: number,
  startCol: number,
  endCol: number,
  styles: {
    font?: Partial<ExcelJS.Font>;
    fillArgb?: string;
    border?: Partial<ExcelJS.Borders>;
    alignment?: Partial<ExcelJS.Alignment>;
  }
) {
  const row = ws.getRow(rowIdx);
  for (let c = startCol; c <= endCol; c++) {
    const cell = row.getCell(c);
    if (styles.font) cell.font = styles.font;
    if (styles.fillArgb) {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: styles.fillArgb },
      };
    }
    if (styles.border) cell.border = styles.border;
    if (styles.alignment) cell.alignment = styles.alignment;
  }
}

function addTitleBlock(
  ws: ExcelJS.Worksheet,
  totalCols: number,
  title: string,
  subtitle: string
): number {
  const r1 = 1;
  ws.mergeCells(r1, 1, r1, totalCols);
  const titleCell = ws.getCell(r1, 1);
  titleCell.value = title;
  styleRange(ws, r1, 1, totalCols, {
    font: makeFont({ size: 15, bold: true, color: { argb: PALETTE.headerBg } }),
    fillArgb: PALETTE.titleBg,
    alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
    border: {
      top: { style: 'medium', color: { argb: PALETTE.strongBorder } },
      left: { style: 'medium', color: { argb: PALETTE.strongBorder } },
      right: { style: 'medium', color: { argb: PALETTE.strongBorder } },
    },
  });
  ws.getRow(r1).height = 30;

  const r2 = 2;
  ws.mergeCells(r2, 1, r2, totalCols);
  const subCell = ws.getCell(r2, 1);
  subCell.value = subtitle;
  styleRange(ws, r2, 1, totalCols, {
    font: makeFont({ size: 10, italic: true, color: { argb: PALETTE.mutedInk } }),
    fillArgb: PALETTE.titleBg,
    alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
    border: {
      left: { style: 'medium', color: { argb: PALETTE.strongBorder } },
      right: { style: 'medium', color: { argb: PALETTE.strongBorder } },
      bottom: { style: 'double', color: { argb: PALETTE.strongBorder } },
    },
  });
  ws.getRow(r2).height = 22;
  ws.getRow(3).height = 10;
  return 4;
}

function addSectionHeader(ws: ExcelJS.Worksheet, rowIdx: number, totalCols: number, label: string): number {
  ws.mergeCells(rowIdx, 1, rowIdx, totalCols);
  ws.getCell(rowIdx, 1).value = label;
  styleRange(ws, rowIdx, 1, totalCols, {
    font: makeFont({ size: 11, bold: true, color: { argb: PALETTE.headerBg } }),
    fillArgb: PALETTE.sectionBg,
    border: {
      top: { style: 'thin', color: { argb: PALETTE.strongBorder } },
      bottom: { style: 'thin', color: { argb: PALETTE.strongBorder } },
      left: { style: 'thin', color: { argb: PALETTE.strongBorder } },
      right: { style: 'thin', color: { argb: PALETTE.strongBorder } },
    },
    alignment: { horizontal: 'left', vertical: 'middle', indent: 1 },
  });
  ws.getRow(rowIdx).height = 23;
  return rowIdx + 1;
}

export async function buildDigestiveExcelWorkbook(
  params: ExportDigestiveExcelParams
): Promise<ExcelJS.Workbook> {
  const { records, checkins, profile, referenceDate } = params;
  const summary = computeMedicalAnalyticsSummary(records, checkins, profile, referenceDate);

  const sortedRecords = [...records].sort(
    (a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime()
  );
  const sortedCheckins = [...checkins].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Catatan BAB — Pelacak Pencernaan';
  workbook.created = referenceDate;
  workbook.modified = referenceDate;
  workbook.subject = 'Laporan Analitik Kesehatan Pencernaan';
  workbook.title = 'Laporan Analitik Kesehatan Pencernaan';

  // =========================================================================
  // SHEET 1: RINGKASAN ANALITIK (A4 Portrait)
  // =========================================================================
  const ws1 = workbook.addWorksheet('Ringkasan Analitik', {
    properties: { tabColor: { argb: 'FF476B4A' } },
  });
  const w1 = [6, 30, 14, 15, 22, 34];
  w1.forEach((w, idx) => {
    ws1.getColumn(idx + 1).width = w;
  });
  applyPrintSetup(ws1, 'portrait');

  let r = addTitleBlock(
    ws1,
    6,
    'LAPORAN ANALITIK KESEHATAN PENCERNAAN',
    'Evaluasi Mandiri Berbasis Skala Bentuk Feses Bristol (Lewis & Heaton, 1997) dan Acuan Frekuensi Klinis'
  );

  // I. IDENTITAS & INFORMASI LAPORAN
  r = addSectionHeader(ws1, r, 6, 'I. IDENTITAS & INFORMASI LAPORAN');
  const dateRangeText =
    sortedRecords.length > 0
      ? `${getDateOnlyID(sortedRecords[sortedRecords.length - 1].dateTime)} s.d. ${getDateOnlyID(sortedRecords[0].dateTime)}`
      : 'Belum ada riwayat BAB tercatat';

  const metaPairs: Array<[string, string, string, string]> = [
    ['Nama Pengguna', profile.name.trim() || 'Tidak dicantumkan', 'Tanggal Cetak', formatDateTimeID(referenceDate.toISOString())],
    [
      'Usia / Jenis Kelamin',
      `${profile.age !== '' && profile.age !== undefined ? `${profile.age} tahun` : '-'} / ${profile.gender || '-'}`,
      'Rentang Data BAB',
      dateRangeText,
    ],
    [
      'Target Cairan Harian',
      formatLitersID(summary.waterGoalLiters),
      'Total Data Tercatat',
      `${summary.totalRecords} BAB · ${summary.totalCheckins} check-in`,
    ],
  ];

  for (const [k1, v1, k2, v2] of metaPairs) {
    ws1.mergeCells(r, 1, r, 2);
    ws1.getCell(r, 1).value = k1;
    ws1.getCell(r, 3).value = v1;
    ws1.mergeCells(r, 3, r, 4);
    ws1.getCell(r, 5).value = k2;
    ws1.getCell(r, 6).value = v2;

    styleRange(ws1, r, 1, 2, {
      font: makeFont({ size: 10, bold: true }),
      fillArgb: PALETTE.zebraBg,
      border: ALL_THIN_BORDERS,
      alignment: { vertical: 'middle', wrapText: true, indent: 1 },
    });
    styleRange(ws1, r, 3, 4, {
      font: makeFont({ size: 10 }),
      fillArgb: PALETTE.white,
      border: ALL_THIN_BORDERS,
      alignment: { vertical: 'middle', wrapText: true },
    });
    styleRange(ws1, r, 5, 5, {
      font: makeFont({ size: 10, bold: true }),
      fillArgb: PALETTE.zebraBg,
      border: ALL_THIN_BORDERS,
      alignment: { vertical: 'middle', wrapText: true, indent: 1 },
    });
    styleRange(ws1, r, 6, 6, {
      font: makeFont({ size: 10 }),
      fillArgb: PALETTE.white,
      border: ALL_THIN_BORDERS,
      alignment: { vertical: 'middle', wrapText: true },
    });
    ws1.getRow(r).height = 22;
    r++;
  }

  ws1.getRow(r).height = 10;
  r++;

  // II. RINGKASAN EKSEKUTIF
  r = addSectionHeader(ws1, r, 6, 'II. RINGKASAN EKSEKUTIF');
  const overallColors = getStatusColors(summary.overallStatusLabel);

  ws1.mergeCells(r, 1, r, 2);
  ws1.getCell(r, 1).value = 'Rata-rata Skala Bristol';
  ws1.getCell(r, 3).value = summary.avgBristolAll !== null ? `Tipe ${summary.avgBristolAll.toFixed(1).replace('.', ',')}` : 'Belum Ada Data';
  ws1.mergeCells(r, 3, r, 4);
  ws1.getCell(r, 5).value = 'Klasifikasi Klinis';
  ws1.getCell(r, 6).value = summary.overallStatusLabel;

  styleRange(ws1, r, 1, 2, {
    font: makeFont({ size: 10.5, bold: true }),
    fillArgb: PALETTE.zebraBg,
    border: ALL_THIN_BORDERS,
    alignment: { vertical: 'middle', wrapText: true, indent: 1 },
  });
  styleRange(ws1, r, 3, 4, {
    font: makeFont({ size: 12, bold: true, color: { argb: overallColors.text } }),
    fillArgb: overallColors.bg,
    border: ALL_THIN_BORDERS,
    alignment: { horizontal: 'center', vertical: 'middle' },
  });
  styleRange(ws1, r, 5, 5, {
    font: makeFont({ size: 10.5, bold: true }),
    fillArgb: PALETTE.zebraBg,
    border: ALL_THIN_BORDERS,
    alignment: { vertical: 'middle', indent: 1 },
  });
  styleRange(ws1, r, 6, 6, {
    font: makeFont({ size: 10.5, bold: true, color: { argb: overallColors.text } }),
    fillArgb: overallColors.bg,
    border: ALL_THIN_BORDERS,
    alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
  });
  ws1.getRow(r).height = 26;
  r++;

  const execRows: Array<[string, string]> = [
    ['Evaluasi Frekuensi', summary.frequencyEvaluation],
    ['Evaluasi Skala Bristol', summary.bristolEvaluation],
    ['Evaluasi Hidrasi', summary.hydrationEvaluation],
  ];
  for (const [label, desc] of execRows) {
    ws1.mergeCells(r, 1, r, 2);
    ws1.mergeCells(r, 3, r, 6);
    ws1.getCell(r, 1).value = label;
    ws1.getCell(r, 3).value = desc;
    styleRange(ws1, r, 1, 2, {
      font: makeFont({ size: 10, bold: true }),
      fillArgb: PALETTE.zebraBg,
      border: ALL_THIN_BORDERS,
      alignment: { vertical: 'middle', wrapText: true, indent: 1 },
    });
    styleRange(ws1, r, 3, 6, {
      font: makeFont({ size: 10 }),
      fillArgb: PALETTE.white,
      border: ALL_THIN_BORDERS,
      alignment: { vertical: 'middle', wrapText: true },
    });
    ws1.getRow(r).height = estimateRowHeight([{ text: desc, colWidth: 85 }], 10, 24);
    r++;
  }

  ws1.getRow(r).height = 10;
  r++;

  // III. INDIKATOR KLINIS UTAMA
  r = addSectionHeader(ws1, r, 6, 'III. INDIKATOR KLINIS UTAMA');
  const kpiHeaders = ['No.', 'Parameter Klinis', 'Nilai', 'Satuan / %', 'Rentang Acuan', 'Interpretasi Ringkas'];
  kpiHeaders.forEach((h, i) => {
    ws1.getCell(r, i + 1).value = h;
  });
  styleRange(ws1, r, 1, 6, {
    font: makeFont({ size: 10, bold: true, color: { argb: PALETTE.headerText } }),
    fillArgb: PALETTE.headerBg,
    border: ALL_THIN_BORDERS,
    alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
  });
  ws1.getRow(r).height = 24;
  r++;

  const kpiData: Array<{
    label: string;
    value: string | number;
    unit: string;
    ref: string;
    note: string;
    tone?: 'ideal' | 'warn' | 'alert' | 'neutral';
  }> = [
    {
      label: 'Frekuensi 7 Hari Terakhir',
      value: summary.count7Days,
      unit: 'kali',
      ref: '3–21× / minggu',
      note:
        summary.count7Days === 0
          ? 'Belum ada catatan minggu ini'
          : summary.count7Days >= 3 && summary.count7Days <= 21
            ? 'Dalam rentang umum'
            : summary.count7Days < 3
              ? 'Cenderung jarang (<3×)'
              : 'Cenderung sering (>3×/hari)',
      tone:
        summary.count7Days === 0
          ? 'neutral'
          : summary.count7Days >= 3 && summary.count7Days <= 21
            ? 'ideal'
            : 'warn',
    },
    {
      label: 'Frekuensi 30 Hari Terakhir',
      value: summary.count30Days,
      unit: 'kali',
      ref: '12–90× / 30 hari',
      note: `Rata-rata ${summary.avgWeekly30Days.toFixed(1).replace('.', ',')}× per minggu`,
      tone: 'neutral',
    },
    {
      label: `Total Tahun Berjalan (${referenceDate.getFullYear()})`,
      value: summary.countYear,
      unit: 'kali',
      ref: 'Pencatatan kontinu',
      note: `Total seluruh riwayat: ${summary.totalRecords} catatan`,
      tone: 'neutral',
    },
    {
      label: 'Rata-rata Skala Bristol',
      value: summary.avgBristolAll !== null ? Number(summary.avgBristolAll.toFixed(2)) : '-',
      unit: 'skala (1–7)',
      ref: 'Tipe 3,0 – 4,0',
      note:
        summary.avgBristolAll === null
          ? 'Belum ada data'
          : summary.avgBristolAll <= 2.4
            ? 'Spektrum keras / sembelit'
            : summary.avgBristolAll <= 4.4
              ? 'Normal – Ideal'
              : summary.avgBristolAll < 5.5
                ? 'Agak lunak'
                : 'Spektrum lembek / diare',
      tone:
        summary.avgBristolAll === null
          ? 'neutral'
          : summary.avgBristolAll > 2.4 && summary.avgBristolAll <= 4.4
            ? 'ideal'
            : summary.avgBristolAll >= 5.5
              ? 'alert'
              : 'warn',
    },
    {
      label: 'Proporsi Normal / Ideal (Tipe 3–4)',
      value: summary.idealCount,
      unit: `${summary.idealPct.toFixed(1).replace('.', ',')}%`,
      ref: 'Target ≥ 70%',
      note: 'Bentuk feses halus, mudah keluar tanpa mengejan',
      tone: summary.totalRecords === 0 ? 'neutral' : summary.idealPct >= 70 ? 'ideal' : 'warn',
    },
    {
      label: 'Proporsi Sembelit (Tipe 1–2)',
      value: summary.constipationCount,
      unit: `${summary.constipationPct.toFixed(1).replace('.', ',')}%`,
      ref: 'Ideal < 20%',
      note: 'Feses keras/menggumpal; terkait kurang cairan atau serat',
      tone:
        summary.totalRecords === 0
          ? 'neutral'
          : summary.constipationPct >= 50
            ? 'alert'
            : summary.constipationPct >= 20
              ? 'warn'
              : 'ideal',
    },
    {
      label: 'Proporsi Agak Lunak (Tipe 5)',
      value: summary.softCount,
      unit: `${summary.softPct.toFixed(1).replace('.', ',')}%`,
      ref: 'Pemantauan ringan',
      note: 'Potongan lunak bertepi jelas; dapat dibantu serat larut',
      tone: 'neutral',
    },
    {
      label: 'Proporsi Diare (Tipe 6–7)',
      value: summary.diarrheaCount,
      unit: `${summary.diarrheaPct.toFixed(1).replace('.', ',')}%`,
      ref: 'Ideal < 10%',
      note: 'Feses lembek/cair; pantau tanda dehidrasi & elektrolit',
      tone:
        summary.totalRecords === 0
          ? 'neutral'
          : summary.diarrheaPct >= 30
            ? 'alert'
            : summary.diarrheaPct >= 10
              ? 'warn'
              : 'ideal',
    },
    {
      label: 'Rata-rata Durasi di Toilet',
      value: summary.avgDurationMinutes !== null ? Number(summary.avgDurationMinutes.toFixed(1)) : '-',
      unit: 'menit',
      ref: '≤ 10 menit',
      note:
        summary.avgDurationMinutes === null
          ? 'Belum ada data durasi valid'
          : summary.avgDurationMinutes <= 10
            ? 'Durasi efisien & sehat'
            : 'Cenderung lama; hindari duduk terlalu lama',
      tone:
        summary.avgDurationMinutes === null
          ? 'neutral'
          : summary.avgDurationMinutes <= 10
            ? 'ideal'
            : 'warn',
    },
    {
      label: 'Rata-rata Asupan Air (Check-in)',
      value: summary.avgWaterLiters !== null ? Number(summary.avgWaterLiters.toFixed(2)) : '-',
      unit: 'liter / hari',
      ref: `≥ ${formatLitersID(summary.waterGoalLiters)}`,
      note:
        summary.avgWaterLiters === null
          ? 'Belum ada check-in gaya hidup'
          : summary.avgWaterLiters >= summary.waterGoalLiters
            ? 'Memenuhi target hidrasi harian'
            : 'Di bawah target hidrasi harian',
      tone:
        summary.avgWaterLiters === null
          ? 'neutral'
          : summary.avgWaterLiters >= summary.waterGoalLiters
            ? 'ideal'
            : 'warn',
    },
    {
      label: 'Total Check-in Gaya Hidup',
      value: summary.totalCheckins,
      unit: 'sesi',
      ref: 'Pemantauan rutin',
      note:
        summary.totalCheckins === 0
          ? 'Belum ada check-in tersimpan'
          : `Terekam bersama evaluasi cairan, serat, aktivitas & keluhan`,
      tone: 'neutral',
    },
  ];

  kpiData.forEach((rowItem, idx) => {
    const zebra = idx % 2 === 1 ? PALETTE.zebraBg : PALETTE.white;
    ws1.getCell(r, 1).value = idx + 1;
    ws1.getCell(r, 2).value = rowItem.label;
    ws1.getCell(r, 3).value = rowItem.value;
    ws1.getCell(r, 4).value = rowItem.unit;
    ws1.getCell(r, 5).value = rowItem.ref;
    ws1.getCell(r, 6).value = rowItem.note;

    styleRange(ws1, r, 1, 6, {
      font: makeFont({ size: 10 }),
      fillArgb: zebra,
      border: ALL_THIN_BORDERS,
      alignment: { vertical: 'middle', wrapText: true },
    });
    ws1.getCell(r, 1).alignment = { horizontal: 'center', vertical: 'middle' };
    ws1.getCell(r, 3).alignment = { horizontal: 'center', vertical: 'middle' };
    ws1.getCell(r, 3).font = makeFont({ size: 10, bold: true });
    ws1.getCell(r, 4).alignment = { horizontal: 'center', vertical: 'middle' };
    ws1.getCell(r, 5).alignment = { horizontal: 'center', vertical: 'middle' };

    if (rowItem.tone === 'ideal' || rowItem.tone === 'warn' || rowItem.tone === 'alert') {
      const bg =
        rowItem.tone === 'ideal'
          ? PALETTE.idealBg
          : rowItem.tone === 'warn'
            ? PALETTE.warnBg
            : PALETTE.alertBg;
      const fg =
        rowItem.tone === 'ideal'
          ? PALETTE.idealText
          : rowItem.tone === 'warn'
            ? PALETTE.warnText
            : PALETTE.alertText;
      ws1.getCell(r, 6).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      ws1.getCell(r, 6).font = makeFont({ size: 9.5, color: { argb: fg } });
    }

    ws1.getRow(r).height = estimateRowHeight(
      [
        { text: rowItem.label, colWidth: w1[1] },
        { text: rowItem.note, colWidth: w1[5] },
      ],
      10,
      21
    );
    r++;
  });

  ws1.getRow(r).height = 10;
  r++;

  // IV. DETEKSI TANDA BAHAYA & CATATAN PERHATIAN
  r = addSectionHeader(ws1, r, 6, 'IV. DETEKSI TANDA BAHAYA & CATATAN PERHATIAN (RED FLAGS)');
  if (summary.redFlags.length === 0) {
    ws1.mergeCells(r, 1, r, 6);
    ws1.getCell(r, 1).value =
      'Tidak terdeteksi tanda bahaya (melena/hitam, hematochezia/merah, akolik/pucat, maupun keluhan berat berulang) dari data yang tercatat.';
    styleRange(ws1, r, 1, 6, {
      font: makeFont({ size: 10, color: { argb: PALETTE.idealText } }),
      fillArgb: PALETTE.idealBg,
      border: ALL_THIN_BORDERS,
      alignment: { vertical: 'middle', wrapText: true, indent: 1 },
    });
    ws1.getRow(r).height = 28;
    r++;
  } else {
    summary.redFlags.forEach((flag) => {
      const colors =
        flag.level === 'tinggi'
          ? { bg: PALETTE.alertBg, fg: PALETTE.alertText, tag: 'TINGGI' }
          : flag.level === 'sedang'
            ? { bg: PALETTE.warnBg, fg: PALETTE.warnText, tag: 'SEDANG' }
            : { bg: PALETTE.neutralBg, fg: PALETTE.neutralText, tag: 'RENDAH' };

      ws1.getCell(r, 1).value = colors.tag;
      ws1.mergeCells(r, 2, r, 3);
      ws1.getCell(r, 2).value = flag.title;
      ws1.mergeCells(r, 4, r, 6);
      ws1.getCell(r, 4).value = flag.detail;

      styleRange(ws1, r, 1, 1, {
        font: makeFont({ size: 9, bold: true, color: { argb: colors.fg } }),
        fillArgb: colors.bg,
        border: ALL_THIN_BORDERS,
        alignment: { horizontal: 'center', vertical: 'middle' },
      });
      styleRange(ws1, r, 2, 3, {
        font: makeFont({ size: 10, bold: true, color: { argb: colors.fg } }),
        fillArgb: colors.bg,
        border: ALL_THIN_BORDERS,
        alignment: { vertical: 'middle', wrapText: true },
      });
      styleRange(ws1, r, 4, 6, {
        font: makeFont({ size: 9.5 }),
        fillArgb: PALETTE.white,
        border: ALL_THIN_BORDERS,
        alignment: { vertical: 'middle', wrapText: true },
      });
      ws1.getRow(r).height = estimateRowHeight(
        [
          { text: flag.title, colWidth: w1[1] + w1[2] },
          { text: flag.detail, colWidth: w1[3] + w1[4] + w1[5] },
        ],
        9.5,
        24
      );
      r++;
    });
  }

  ws1.getRow(r).height = 10;
  r++;

  // V. REKOMENDASI KESEHATAN UMUM
  r = addSectionHeader(ws1, r, 6, 'V. REKOMENDASI KESEHATAN UMUM');
  summary.recommendations.forEach((rec, idx) => {
    ws1.getCell(r, 1).value = idx + 1;
    ws1.mergeCells(r, 2, r, 6);
    ws1.getCell(r, 2).value = rec;
    const isPriority = rec.startsWith('PRIORITAS MEDIS');
    styleRange(ws1, r, 1, 1, {
      font: makeFont({ size: 10, bold: true, color: { argb: isPriority ? PALETTE.alertText : PALETTE.ink } }),
      fillArgb: isPriority ? PALETTE.alertBg : PALETTE.zebraBg,
      border: ALL_THIN_BORDERS,
      alignment: { horizontal: 'center', vertical: 'middle' },
    });
    styleRange(ws1, r, 2, 6, {
      font: makeFont({ size: 10, bold: isPriority, color: { argb: isPriority ? PALETTE.alertText : PALETTE.ink } }),
      fillArgb: isPriority ? PALETTE.alertBg : PALETTE.white,
      border: ALL_THIN_BORDERS,
      alignment: { vertical: 'middle', wrapText: true },
    });
    ws1.getRow(r).height = estimateRowHeight(
      [{ text: rec, colWidth: w1[1] + w1[2] + w1[3] + w1[4] + w1[5] }],
      10,
      24
    );
    r++;
  });

  ws1.getRow(r).height = 10;
  r++;

  // VI. REFERENSI & PENYANGKALAN MEDIS
  r = addSectionHeader(ws1, r, 6, 'VI. REFERENSI ILMIAH & PENYANGKALAN MEDIS (DISCLAIMER)');
  ws1.mergeCells(r, 1, r, 6);
  ws1.getCell(r, 1).value = summary.disclaimer;
  styleRange(ws1, r, 1, 6, {
    font: makeFont({ size: 9.5, italic: true, color: { argb: PALETTE.mutedInk } }),
    fillArgb: PALETTE.zebraBg,
    border: ALL_THIN_BORDERS,
    alignment: { vertical: 'middle', wrapText: true },
  });
  ws1.getRow(r).height = estimateRowHeight([{ text: summary.disclaimer, colWidth: 118 }], 9.5, 42);
  r++;

  summary.references.forEach((refText, idx) => {
    ws1.mergeCells(r, 1, r, 6);
    ws1.getCell(r, 1).value = `[${idx + 1}] ${refText}`;
    styleRange(ws1, r, 1, 6, {
      font: makeFont({ size: 9, italic: true, color: { argb: PALETTE.mutedInk } }),
      fillArgb: PALETTE.white,
      border: ALL_THIN_BORDERS,
      alignment: { vertical: 'middle', wrapText: true },
    });
    ws1.getRow(r).height = estimateRowHeight([{ text: refText, colWidth: 120 }], 9, 20);
    r++;
  });

  // =========================================================================
  // SHEET 2: TREN MINGGUAN (8 Minggu Terakhir)
  // =========================================================================
  const ws2 = workbook.addWorksheet('Tren Mingguan', {
    properties: { tabColor: { argb: 'FF5B845E' } },
  });
  const w2 = [6, 24, 13, 15, 16, 15, 16, 21, 36];
  w2.forEach((w, idx) => {
    ws2.getColumn(idx + 1).width = w;
  });
  applyPrintSetup(ws2, 'landscape');
  ws2.views = [{ state: 'frozen', ySplit: 4, showGridLines: true }];

  let r2 = addTitleBlock(
    ws2,
    9,
    'TREN SKALA BRISTOL MINGGUAN',
    'Rekapitulasi 8 Minggu Terakhir (Acuan Klinis: Skala Bristol Tipe 3–4 Normal–Ideal · Frekuensi Umum 3–21×/minggu · Deteksi Tanda Bahaya)'
  );

  const trendHeaders = [
    'No.',
    'Periode Minggu',
    'Jumlah BAB',
    'Ideal (Tipe 3–4)',
    'Rata-rata Bristol',
    'Asupan Air (L)',
    'Sinyal Risiko',
    'Status Klinis',
    'Catatan Evaluasi',
  ];
  trendHeaders.forEach((h, i) => {
    ws2.getCell(r2, i + 1).value = h;
  });
  styleRange(ws2, r2, 1, 9, {
    font: makeFont({ size: 10, bold: true, color: { argb: PALETTE.headerText } }),
    fillArgb: PALETTE.headerBg,
    border: ALL_THIN_BORDERS,
    alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
  });
  ws2.getRow(r2).height = 28;
  r2++;

  const trendStartRow = r2;
  summary.weeklyTrend.forEach((pt, idx) => {
    const zebra = idx % 2 === 1 ? PALETTE.zebraBg : PALETTE.white;
    const statusColors = getStatusColors(pt.statusLabel);

    ws2.getCell(r2, 1).value = idx + 1;
    ws2.getCell(r2, 2).value = idx === summary.weeklyTrend.length - 1 ? `${pt.rangeLabel} (Minggu Ini)` : pt.rangeLabel;
    ws2.getCell(r2, 3).value = pt.count;
    ws2.getCell(r2, 4).value = pt.idealCount;
    ws2.getCell(r2, 5).value = pt.avgBristol !== null ? pt.avgBristol : '-';
    ws2.getCell(r2, 6).value = pt.avgWater !== null ? pt.avgWater : '-';
    ws2.getCell(r2, 7).value = pt.redFlagCount;
    ws2.getCell(r2, 8).value = pt.statusLabel;
    ws2.getCell(r2, 9).value = pt.noteSummary;

    styleRange(ws2, r2, 1, 9, {
      font: makeFont({ size: 10 }),
      fillArgb: zebra,
      border: ALL_THIN_BORDERS,
      alignment: { vertical: 'middle', wrapText: true },
    });
    for (const c of [1, 3, 4, 5, 6, 7]) {
      ws2.getCell(r2, c).alignment = { horizontal: 'center', vertical: 'middle' };
    }
    if (pt.avgBristol !== null) ws2.getCell(r2, 5).numFmt = '0.00';
    if (pt.avgWater !== null) ws2.getCell(r2, 6).numFmt = '0.00';
    ws2.getCell(r2, 7).numFmt = '0';
    if (pt.redFlagCount > 0) {
      ws2.getCell(r2, 7).font = makeFont({ size: 10, bold: true, color: { argb: PALETTE.alertText } });
      ws2.getCell(r2, 7).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PALETTE.alertBg } };
    }
    ws2.getCell(r2, 8).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: statusColors.bg } };
    ws2.getCell(r2, 8).font = makeFont({ size: 9.5, bold: true, color: { argb: statusColors.text } });
    ws2.getCell(r2, 8).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };

    ws2.getRow(r2).height = estimateRowHeight(
      [
        { text: pt.rangeLabel, colWidth: w2[1] },
        { text: pt.noteSummary, colWidth: w2[8] },
      ],
      10,
      23
    );
    r2++;
  });
  const trendEndRow = r2 - 1;

  // Footer total/average row with real Excel formulas
  const totalBab8w = summary.weeklyTrend.reduce((s, p) => s + p.count, 0);
  const totalIdeal8w = summary.weeklyTrend.reduce((s, p) => s + p.idealCount, 0);
  const totalFlags8w = summary.weeklyTrend.reduce((s, p) => s + p.redFlagCount, 0);
  ws2.mergeCells(r2, 1, r2, 2);
  ws2.getCell(r2, 1).value = 'Total / Rata-rata (8 Minggu)';
  ws2.getCell(r2, 3).value = { formula: `SUM(C${trendStartRow}:C${trendEndRow})`, result: totalBab8w };
  ws2.getCell(r2, 4).value = { formula: `SUM(D${trendStartRow}:D${trendEndRow})`, result: totalIdeal8w };
  ws2.getCell(r2, 5).value =
    summary.avgBristolAll !== null
      ? { formula: `IFERROR(AVERAGE(E${trendStartRow}:E${trendEndRow}),"-")`, result: summary.avgBristolAll }
      : '-';
  ws2.getCell(r2, 6).value =
    summary.avgWaterLiters !== null
      ? { formula: `IFERROR(AVERAGE(F${trendStartRow}:F${trendEndRow}),"-")`, result: summary.avgWaterLiters }
      : '-';
  ws2.getCell(r2, 7).value = { formula: `SUM(G${trendStartRow}:G${trendEndRow})`, result: totalFlags8w };
  ws2.getCell(r2, 8).value = summary.overallStatusLabel;
  ws2.getCell(r2, 9).value = 'Tipe 1–2 Sembelit · Tipe 3–4 Normal–Ideal · Tipe 5 Agak Lunak · Tipe 6–7 Diare';

  styleRange(ws2, r2, 1, 9, {
    font: makeFont({ size: 10, bold: true }),
    fillArgb: PALETTE.sectionBg,
    border: {
      top: { style: 'medium', color: { argb: PALETTE.strongBorder } },
      bottom: { style: 'double', color: { argb: PALETTE.strongBorder } },
      left: THIN_BORDER,
      right: THIN_BORDER,
    },
    alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
  });
  ws2.getCell(r2, 1).alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
  ws2.getCell(r2, 9).font = makeFont({ size: 8.5, italic: true, color: { argb: PALETTE.mutedInk } });
  ws2.getCell(r2, 9).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
  if (typeof ws2.getCell(r2, 5).value === 'object') ws2.getCell(r2, 5).numFmt = '0.00';
  if (typeof ws2.getCell(r2, 6).value === 'object') ws2.getCell(r2, 6).numFmt = '0.00';
  ws2.getRow(r2).height = 28;

  // =========================================================================
  // SHEET 3: RIWAYAT BAB
  // =========================================================================
  const ws3 = workbook.addWorksheet('Riwayat BAB', {
    properties: { tabColor: { argb: 'FF8B5E3C' } },
  });
  const w3 = [6, 15, 22, 23, 15, 16, 26, 28, 17];
  w3.forEach((w, idx) => {
    ws3.getColumn(idx + 1).width = w;
  });
  applyPrintSetup(ws3, 'landscape');
  ws3.views = [{ state: 'frozen', ySplit: 4, showGridLines: true }];

  let r3 = addTitleBlock(
    ws3,
    9,
    'RIWAYAT LENGKAP BUANG AIR BESAR (BAB)',
    `Diurutkan dari catatan terbaru · Total ${sortedRecords.length} catatan tersimpan`
  );

  const recHeaders = [
    'No.',
    'Tanggal',
    'Jam & Durasi',
    'Tipe Bristol',
    'Kategori Klinis',
    'Warna Feses',
    'Interpretasi Warna',
    'Catatan / Keluhan',
    'Status Penilaian',
  ];
  recHeaders.forEach((h, i) => {
    ws3.getCell(r3, i + 1).value = h;
  });
  styleRange(ws3, r3, 1, 9, {
    font: makeFont({ size: 10, bold: true, color: { argb: PALETTE.headerText } }),
    fillArgb: PALETTE.headerBg,
    border: ALL_THIN_BORDERS,
    alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
  });
  ws3.getRow(r3).height = 26;
  r3++;

  if (sortedRecords.length === 0) {
    ws3.mergeCells(r3, 1, r3, 9);
    ws3.getCell(r3, 1).value = 'Belum ada catatan BAB yang tersimpan.';
    styleRange(ws3, r3, 1, 9, {
      font: makeFont({ size: 10, italic: true, color: { argb: PALETTE.mutedInk } }),
      fillArgb: PALETTE.zebraBg,
      border: ALL_THIN_BORDERS,
      alignment: { horizontal: 'center', vertical: 'middle' },
    });
    ws3.getRow(r3).height = 26;
  } else {
    sortedRecords.forEach((rec, idx) => {
      const zebra = idx % 2 === 1 ? PALETTE.zebraBg : PALETTE.white;
      const bristol = BRISTOL_SCALE.find((b) => b.value === Number(rec.type));
      const colorAssess = getColorClinicalAssessment(rec.color);
      const isRedFlag =
        colorAssess.level === 'redflag' ||
        /(darah|berdarah|merah segar|hitam pekat|melena)/i.test(rec.note || '');
      const statusText = isRedFlag
        ? 'Perlu Evaluasi Medis'
        : Number(rec.type) === 3 || Number(rec.type) === 4
          ? 'Optimal / Normal'
          : Number(rec.type) <= 2 || Number(rec.type) >= 6
            ? 'Perlu Pemantauan'
            : 'Cukup Baik';
      const stColors = getStatusColors(statusText);

      const vals = [
        idx + 1,
        getDateOnlyID(rec.dateTime),
        getTimeRangeID(rec),
        bristol ? bristol.title : `Tipe ${rec.type}`,
        bristol ? bristol.category : '-',
        rec.color || '-',
        colorAssess.interpretation,
        rec.note?.trim() || '-',
        statusText,
      ];
      vals.forEach((v, ci) => {
        ws3.getCell(r3, ci + 1).value = v;
      });
      styleRange(ws3, r3, 1, 9, {
        font: makeFont({ size: 9.5 }),
        fillArgb: zebra,
        border: ALL_THIN_BORDERS,
        alignment: { vertical: 'middle', wrapText: true },
      });
      for (const c of [1, 2, 5, 6, 9]) {
        ws3.getCell(r3, c).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      }
      ws3.getCell(r3, 9).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: stColors.bg } };
      ws3.getCell(r3, 9).font = makeFont({ size: 9, bold: true, color: { argb: stColors.text } });

      ws3.getRow(r3).height = estimateRowHeight(
        [
          { text: String(vals[2]), colWidth: w3[2] },
          { text: String(vals[3]), colWidth: w3[3] },
          { text: String(vals[6]), colWidth: w3[6] },
          { text: String(vals[7]), colWidth: w3[7] },
        ],
        9.5,
        24
      );
      r3++;
    });
  }

  // =========================================================================
  // SHEET 4: CHECK-IN GAYA HIDUP
  // =========================================================================
  const ws4 = workbook.addWorksheet('Check-in Gaya Hidup', {
    properties: { tabColor: { argb: 'FF4E7F9C' } },
  });
  const w4 = [6, 17, 25, 13, 14, 18, 19, 34, 36];
  w4.forEach((w, idx) => {
    ws4.getColumn(idx + 1).width = w;
  });
  applyPrintSetup(ws4, 'landscape');
  ws4.views = [{ state: 'frozen', ySplit: 4, showGridLines: true }];

  let r4 = addTitleBlock(
    ws4,
    9,
    'RIWAYAT CHECK-IN GAYA HIDUP & HIDRASI',
    `Catatan pola makan, cairan, aktivitas fisik, dan keluhan pencernaan · Total ${sortedCheckins.length} check-in`
  );

  const chkHeaders = [
    'No.',
    'Tanggal',
    'Menu Makanan',
    'Air (Liter)',
    'Aktivitas Fisik',
    'Keluhan Perut',
    'Klasifikasi',
    'Ringkasan Analisis',
    'Rekomendasi Utama',
  ];
  chkHeaders.forEach((h, i) => {
    ws4.getCell(r4, i + 1).value = h;
  });
  styleRange(ws4, r4, 1, 9, {
    font: makeFont({ size: 10, bold: true, color: { argb: PALETTE.headerText } }),
    fillArgb: PALETTE.headerBg,
    border: ALL_THIN_BORDERS,
    alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
  });
  ws4.getRow(r4).height = 26;
  r4++;

  if (sortedCheckins.length === 0) {
    ws4.mergeCells(r4, 1, r4, 9);
    ws4.getCell(r4, 1).value = 'Belum ada check-in gaya hidup yang tersimpan.';
    styleRange(ws4, r4, 1, 9, {
      font: makeFont({ size: 10, italic: true, color: { argb: PALETTE.mutedInk } }),
      fillArgb: PALETTE.zebraBg,
      border: ALL_THIN_BORDERS,
      alignment: { horizontal: 'center', vertical: 'middle' },
    });
    ws4.getRow(r4).height = 26;
  } else {
    sortedCheckins.forEach((chk, idx) => {
      const zebra = idx % 2 === 1 ? PALETTE.zebraBg : PALETTE.white;
      const stColors = getStatusColors(chk.label);
      const foodsText = chk.foods.length > 0 ? chk.foods.join(', ') : '-';
      const actionsText = chk.actions.length > 0 ? chk.actions.map((a) => `• ${a}`).join('\n') : '-';

      const vals = [
        idx + 1,
        getDateOnlyID(chk.createdAt),
        foodsText,
        Number(chk.waterLiters || 0),
        chk.exercise,
        chk.discomfort,
        chk.label,
        chk.summary || '-',
        actionsText,
      ];
      vals.forEach((v, ci) => {
        ws4.getCell(r4, ci + 1).value = v;
      });
      styleRange(ws4, r4, 1, 9, {
        font: makeFont({ size: 9.5 }),
        fillArgb: zebra,
        border: ALL_THIN_BORDERS,
        alignment: { vertical: 'middle', wrapText: true },
      });
      for (const c of [1, 2, 4, 5, 6, 7]) {
        ws4.getCell(r4, c).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      }
      ws4.getCell(r4, 4).numFmt = '0.00';
      ws4.getCell(r4, 7).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: stColors.bg } };
      ws4.getCell(r4, 7).font = makeFont({ size: 9, bold: true, color: { argb: stColors.text } });

      ws4.getRow(r4).height = estimateRowHeight(
        [
          { text: foodsText, colWidth: w4[2] },
          { text: chk.summary || '-', colWidth: w4[7] },
          { text: actionsText, colWidth: w4[8] },
        ],
        9.5,
        28
      );
      r4++;
    });
  }

  return workbook;
}

export async function exportDigestiveReportExcel(params: ExportDigestiveExcelParams): Promise<string> {
  const workbook = await buildDigestiveExcelWorkbook(params);
  const buffer = await workbook.xlsx.writeBuffer();
  const dateStamp = getLocalDateKey(params.referenceDate);
  const fileName = `Laporan_Analitik_Pencernaan_${dateStamp}.xlsx`;

  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);

  return fileName;
}
