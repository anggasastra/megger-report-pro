'use strict';

const ExcelJS = require('exceljs');

const NAVY = '1B365D';
const SLATE_DARK = '1E293B';
const SLATE_MID = '475569';
const SLATE_LIGHT = 'F1F5F9';
const ZEBRA = 'F8FAFC';
const BORDER_COLOR = 'CBD5E1';
const BLUE_BG = 'EFF6FF';
const GREEN_BG = 'DCFCE7';
const GREEN_TXT = '166534';
const AMBER_BG = 'FEF3C7';
const AMBER_TXT = '92400E';
const RED_BG = 'FEE2E2';
const RED_TXT = '991B1B';

const THIN_BORDER = {
  top: { style: 'thin', color: { argb: BORDER_COLOR } },
  left: { style: 'thin', color: { argb: BORDER_COLOR } },
  bottom: { style: 'thin', color: { argb: BORDER_COLOR } },
  right: { style: 'thin', color: { argb: BORDER_COLOR } }
};

function parseDataUrlImage(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const m = dataUrl.match(/^data:image\/(png|jpe?g);base64,(.+)$/i);
  if (!m) return null;
  const ext = m[1].toLowerCase() === 'png' ? 'png' : 'jpeg';
  try {
    return { extension: ext, buffer: Buffer.from(m[2], 'base64') };
  } catch (_) {
    return null;
  }
}

function colLetter(n) {
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function addKopSurat(ws, wb, cfg, colCount, logoDataUrl) {
  const lastCol = colLetter(colCount);
  ws.mergeCells('A1:A4');
  ws.mergeCells(`B1:${lastCol}1`);
  ws.mergeCells(`B2:${lastCol}2`);
  ws.mergeCells(`B3:${lastCol}3`);
  ws.mergeCells(`B4:${lastCol}4`);

  ws.getRow(1).height = 26;
  ws.getRow(2).height = 18;
  ws.getRow(3).height = 17;
  ws.getRow(4).height = 17;

  const c1 = ws.getCell('B1');
  c1.value = (cfg.companyName || 'PERUSAHAAN INSTALATIR LISTRIK').toUpperCase();
  c1.font = { name: 'Segoe UI', size: 17, bold: true, color: { argb: NAVY } };
  c1.alignment = { horizontal: 'center', vertical: 'middle' };

  const c2 = ws.getCell('B2');
  c2.value = cfg.companyTagline || '';
  c2.font = { name: 'Segoe UI', size: 10.5, bold: true, color: { argb: SLATE_DARK } };
  c2.alignment = { horizontal: 'center', vertical: 'middle' };

  const c3 = ws.getCell('B3');
  c3.value = cfg.companyAddress || '';
  c3.font = { name: 'Segoe UI', size: 9.5, color: { argb: SLATE_MID } };
  c3.alignment = { horizontal: 'center', vertical: 'middle' };

  const contact = [
    cfg.companyPhone ? `Telp/WA: ${cfg.companyPhone}` : '',
    cfg.companyEmail ? `Email: ${cfg.companyEmail}` : ''
  ].filter(Boolean).join('  •  ');
  const c4 = ws.getCell('B4');
  c4.value = contact;
  c4.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: NAVY } };
  c4.alignment = { horizontal: 'center', vertical: 'middle' };

  for (let c = 1; c <= colCount; c++) {
    ws.getCell(4, c).border = { bottom: { style: 'double', color: { argb: NAVY } } };
  }

  const img = parseDataUrlImage(logoDataUrl || cfg.companyLogo);
  if (img) {
    const imgId = wb.addImage({ buffer: img.buffer, extension: img.extension });
    ws.addImage(imgId, {
      tl: { col: 0.06, row: 0.04 },
      ext: { width: 96, height: 96 }
    });
  }

  ws.getRow(5).height = 7;
  return 6;
}

function addSectionHeader(ws, rowIdx, colCount, text) {
  const lastCol = colLetter(colCount);
  ws.mergeCells(`A${rowIdx}:${lastCol}${rowIdx}`);
  const cell = ws.getCell(`A${rowIdx}`);
  cell.value = text;
  cell.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FFFFFF' } };
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
  cell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
  ws.getRow(rowIdx).height = 20;
  return rowIdx + 1;
}

function addSignatureBlock(ws, wb, startRow, colCount, state, cfg) {
  const mid = Math.floor(colCount / 2);
  const leftEnd = colLetter(mid);
  const rightStart = colLetter(mid + 1);
  const rightEnd = colLetter(colCount);

  const rRole = startRow;
  const rSpace1 = startRow + 1;
  const rSpace2 = startRow + 2;
  const rSpace3 = startRow + 3;
  const rName = startRow + 4;

  ws.mergeCells(`A${rRole}:${leftEnd}${rRole}`);
  ws.mergeCells(`${rightStart}${rRole}:${rightEnd}${rRole}`);
  ws.mergeCells(`A${rSpace1}:${leftEnd}${rSpace3}`);
  ws.mergeCells(`${rightStart}${rSpace1}:${rightEnd}${rSpace3}`);
  ws.mergeCells(`A${rName}:${leftEnd}${rName}`);
  ws.mergeCells(`${rightStart}${rName}:${rightEnd}${rName}`);

  ws.getRow(rRole).height = 18;
  ws.getRow(rSpace1).height = 20;
  ws.getRow(rSpace2).height = 20;
  ws.getRow(rSpace3).height = 16;
  ws.getRow(rName).height = 20;

  const leftRole = ws.getCell(`A${rRole}`);
  leftRole.value = cfg.inspectorRole || 'Pemeriksa / Electrical Engineer';
  leftRole.font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: SLATE_MID } };
  leftRole.alignment = { horizontal: 'center', vertical: 'middle' };

  const rightRole = ws.getCell(`${rightStart}${rRole}`);
  rightRole.value = cfg.witnessRole || 'Perwakilan Pemilik Proyek / Pengawas';
  rightRole.font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: SLATE_MID } };
  rightRole.alignment = { horizontal: 'center', vertical: 'middle' };

  const sigI = parseDataUrlImage(state.sigInspector);
  if (sigI) {
    const idI = wb.addImage({ buffer: sigI.buffer, extension: sigI.extension });
    ws.addImage(idI, {
      tl: { col: Math.max(0.4, (mid / 2) - 0.8), row: rSpace1 - 0.85 },
      ext: { width: 115, height: 50 }
    });
  }
  const sigW = parseDataUrlImage(state.sigWitness);
  if (sigW) {
    const idW = wb.addImage({ buffer: sigW.buffer, extension: sigW.extension });
    ws.addImage(idW, {
      tl: { col: mid + Math.max(0.4, ((colCount - mid) / 2) - 0.8), row: rSpace1 - 0.85 },
      ext: { width: 115, height: 50 }
    });
  }

  const leftName = ws.getCell(`A${rName}`);
  leftName.value = state.inspectorName ? `( ${state.inspectorName} )` : '( ........................................ )';
  leftName.font = { name: 'Segoe UI', size: 9.5, bold: true, underline: true, color: { argb: NAVY } };
  leftName.alignment = { horizontal: 'center', vertical: 'middle' };

  const rightName = ws.getCell(`${rightStart}${rName}`);
  rightName.value = state.witnessName ? `( ${state.witnessName} )` : '( ........................................ )';
  rightName.font = { name: 'Segoe UI', size: 9.5, bold: true, underline: true, color: { argb: NAVY } };
  rightName.alignment = { horizontal: 'center', vertical: 'middle' };

  for (let r = rRole; r <= rName; r++) {
    for (let c = 1; c <= colCount; c++) {
      const cell = ws.getCell(r, c);
      cell.border = {
        top: r === rRole ? { style: 'thin', color: { argb: BORDER_COLOR } } : undefined,
        bottom: r === rName ? { style: 'thin', color: { argb: BORDER_COLOR } } : undefined,
        left: (c === 1 || c === mid + 1) ? { style: 'thin', color: { argb: BORDER_COLOR } } : undefined,
        right: (c === mid || c === colCount) ? { style: 'thin', color: { argb: BORDER_COLOR } } : undefined
      };
    }
  }

  return rName + 1;
}

function parseMeggerDisplay(rawVal) {
  const raw = String(rawVal || '').trim();
  if (!raw) return { value: '', unit: '', numeric: null };
  if (/^(ol|inf|∞)$/i.test(raw)) return { value: raw.toUpperCase(), unit: '', numeric: null };
  let unit = 'MΩ';
  let cleaned = raw;
  if (/\s*(g\s*[Ωω]|gohm)$/i.test(raw)) {
    cleaned = raw.replace(/\s*(g\s*[Ωω]|gohm)$/i, '').trim();
    unit = 'GΩ';
  } else if (/\s*(k\s*[Ωω]|kohm)$/i.test(raw)) {
    cleaned = raw.replace(/\s*(k\s*[Ωω]|kohm)$/i, '').trim();
    unit = 'kΩ';
  } else if (/\s*(m\s*[Ωω]|mohm)$/i.test(raw)) {
    cleaned = raw.replace(/\s*(m\s*[Ωω]|mohm)$/i, '').trim();
    unit = 'MΩ';
  }
  const num = Number(cleaned.replace(',', '.'));
  if (!Number.isNaN(num) && cleaned !== '') {
    return { value: num, unit, numeric: num };
  }
  return { value: cleaned, unit, numeric: null };
}

function categoryColors(cat) {
  const c = String(cat || '').toLowerCase();
  if (c.includes('sangat baik') || c === 'baik') return { bg: GREEN_BG, fg: GREEN_TXT };
  if (c.includes('kurang')) return { bg: AMBER_BG, fg: AMBER_TXT };
  if (c.includes('buruk') || c.includes('tidak')) return { bg: RED_BG, fg: RED_TXT };
  return { bg: 'FFFFFF', fg: SLATE_DARK };
}

async function buildExcelWorkbook(payload) {
  const state = (payload && payload.state) || {};
  const cfg = (payload && payload.settings) || {};
  const baNo = String((payload && payload.baNo) || '');
  const meggerNo = String((payload && payload.meggerNo) || '');
  const groups = Array.isArray(payload && payload.groups) ? payload.groups : [];

  const wb = new ExcelJS.Workbook();
  wb.creator = cfg.companyName || 'MeggerReport Pro';
  wb.created = new Date();
  wb.modified = new Date();

  const tanggalStr = [state.day, state.date, state.month, state.year].filter(Boolean).join(' ').replace(/^(\S+)\s+/, '$1, ');
  const calStr = [cfg.meterCalNo ? `No. ${cfg.meterCalNo}` : '', cfg.meterCalExp ? `s.d. ${cfg.meterCalExp}` : ''].filter(Boolean).join(' ');
  const meterStr = `${cfg.meterBrand || ''} ${cfg.meterModel || ''}`.trim() +
    (cfg.meterSn ? ` (SN: ${cfg.meterSn})` : '') +
    (calStr ? ` — Kalibrasi: ${calStr}` : '');
  const isPass = !/tidak\s*lulus|gagal|perbaikan/i.test(String(state.conclusionStatus || ''));

  // =========================================================================
  // SHEET 1: BERITA ACARA
  // =========================================================================
  const wsBA = wb.addWorksheet('Berita Acara', {
    views: [{ showGridLines: true }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 1,
      margins: { left: 0.45, right: 0.45, top: 0.45, bottom: 0.45, header: 0.2, footer: 0.2 }
    }
  });
  wsBA.columns = [
    { width: 13 }, { width: 16 }, { width: 22 }, { width: 15 }, { width: 16 }, { width: 20 }
  ];

  let r = addKopSurat(wsBA, wb, cfg, 6, state.customLogo);

  // Title banner
  wsBA.mergeCells(`A${r}:F${r}`);
  wsBA.getRow(r).height = 22;
  Object.assign(wsBA.getCell(`A${r}`), {
    value: 'BERITA ACARA PEMERIKSAAN & PENGUJIAN INSTALASI LISTRIK',
    font: { name: 'Segoe UI', size: 12, bold: true, color: { argb: NAVY } },
    alignment: { horizontal: 'center', vertical: 'middle' },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: BLUE_BG } }
  });
  r++;

  wsBA.mergeCells(`A${r}:F${r}`);
  wsBA.getRow(r).height = 17;
  Object.assign(wsBA.getCell(`A${r}`), {
    value: `Nomor: ${baNo}`,
    font: { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: SLATE_DARK } },
    alignment: { horizontal: 'center', vertical: 'middle' },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: BLUE_BG } }
  });
  r += 2;

  // Opening paragraph
  wsBA.mergeCells(`A${r}:F${r}`);
  wsBA.getRow(r).height = 30;
  Object.assign(wsBA.getCell(`A${r}`), {
    value: `Pada hari ini, ${tanggalStr || '-'}, telah dilaksanakan pemeriksaan visual dan pengujian tahanan isolasi (Megger Test) instalasi listrik secara langsung di lapangan dengan rincian sebagai berikut:`,
    font: { name: 'Segoe UI', size: 9.5, color: { argb: SLATE_DARK } },
    alignment: { horizontal: 'left', vertical: 'middle', wrapText: true }
  });
  r += 2;

  r = addSectionHeader(wsBA, r, 6, 'A. IDENTITAS PROYEK & DATA INSTALASI');

  const baPairs = [
    ['Project / Lokasi', state.location || '-', 'Tanggal Pengujian', tanggalStr || '-'],
    ['Kode Panel / SLD', state.panelCode || '-', 'No. NIDI / ID PLN', state.nidiPln || '-'],
    ['Sistem Instalasi', state.phaseType || '-', 'Tegangan Uji DC', state.testVoltage || '-'],
    ['MCB Utama', state.mcbUtama || '-', 'Suhu / Kelembapan', state.ambientEnv || '-'],
    ['Daya Terpasang', state.dayaTerpasang || '-', 'Daya Terpakai', state.dayaTerpakai || '-'],
    ['Kondisi Panel', state.kondisiPanel || '-', 'Kabel & Terminasi', state.kondisiKabel || '-'],
    ['Pentanahan (PE)', state.groundingPE || '-', 'Kategori Umum', state.baCategory || '-']
  ];

  baPairs.forEach((pair, idx) => {
    wsBA.mergeCells(`A${r}:B${r}`);
    wsBA.mergeCells(`E${r}:F${r}`);
    wsBA.getRow(r).height = 20;
    const isAlt = idx % 2 === 1;

    const l1 = wsBA.getCell(`A${r}`);
    l1.value = pair[0];
    l1.font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: NAVY } };
    l1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SLATE_LIGHT } };
    l1.alignment = { vertical: 'middle', indent: 1 };

    const v1 = wsBA.getCell(`C${r}`);
    v1.value = pair[1];
    v1.font = { name: 'Segoe UI', size: 9, color: { argb: SLATE_DARK } };
    if (isAlt) v1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA } };
    v1.alignment = { vertical: 'middle', wrapText: true };

    const l2 = wsBA.getCell(`D${r}`);
    l2.value = pair[2];
    l2.font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: NAVY } };
    l2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SLATE_LIGHT } };
    l2.alignment = { vertical: 'middle', indent: 1 };

    const v2 = wsBA.getCell(`E${r}`);
    v2.value = pair[3];
    v2.font = { name: 'Segoe UI', size: 9, bold: pair[2] === 'Kategori Umum', color: { argb: SLATE_DARK } };
    if (pair[2] === 'Kategori Umum') {
      const cc = categoryColors(pair[3]);
      v2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: cc.bg } };
      v2.font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: cc.fg } };
    } else if (isAlt) {
      v2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA } };
    }
    v2.alignment = { vertical: 'middle', wrapText: true };

    for (let c = 1; c <= 6; c++) wsBA.getCell(r, c).border = THIN_BORDER;
    r++;
  });

  if (state.installNote) {
    wsBA.mergeCells(`A${r}:B${r}`);
    wsBA.mergeCells(`C${r}:F${r}`);
    wsBA.getRow(r).height = 24;
    wsBA.getCell(`A${r}`).value = 'Catatan Kondisi';
    wsBA.getCell(`A${r}`).font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: NAVY } };
    wsBA.getCell(`A${r}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SLATE_LIGHT } };
    wsBA.getCell(`A${r}`).alignment = { vertical: 'middle', indent: 1 };
    wsBA.getCell(`C${r}`).value = state.installNote;
    wsBA.getCell(`C${r}`).font = { name: 'Segoe UI', size: 9, color: { argb: SLATE_DARK } };
    wsBA.getCell(`C${r}`).alignment = { vertical: 'middle', wrapText: true };
    for (let c = 1; c <= 6; c++) wsBA.getCell(r, c).border = THIN_BORDER;
    r++;
  }

  r++;
  r = addSectionHeader(wsBA, r, 6, 'B. ALAT UKUR & RUANG LINGKUP PENGUJIAN');

  const scopeRows = [
    ['Alat Ukur Megger', meterStr || '-'],
    ['Ruang Lingkup Group', groups.length ? groups.map((g, i) => `${i + 1}. ${g.groupName}${g.subArea ? ` (${g.subArea})` : ''}`).join('  |  ') : '-']
  ];
  scopeRows.forEach((sr) => {
    wsBA.mergeCells(`A${r}:B${r}`);
    wsBA.mergeCells(`C${r}:F${r}`);
    wsBA.getRow(r).height = sr[0] === 'Ruang Lingkup Group' ? 30 : 21;
    wsBA.getCell(`A${r}`).value = sr[0];
    wsBA.getCell(`A${r}`).font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: NAVY } };
    wsBA.getCell(`A${r}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SLATE_LIGHT } };
    wsBA.getCell(`A${r}`).alignment = { vertical: 'middle', indent: 1 };
    wsBA.getCell(`C${r}`).value = sr[1];
    wsBA.getCell(`C${r}`).font = { name: 'Segoe UI', size: 9, color: { argb: SLATE_DARK } };
    wsBA.getCell(`C${r}`).alignment = { vertical: 'middle', wrapText: true };
    for (let c = 1; c <= 6; c++) wsBA.getCell(r, c).border = THIN_BORDER;
    r++;
  });

  r++;
  r = addSectionHeader(wsBA, r, 6, 'C. KESIMPULAN & LAMPIRAN DOKUMEN');

  wsBA.mergeCells(`A${r}:B${r}`);
  wsBA.mergeCells(`C${r}:F${r}`);
  wsBA.getRow(r).height = 22;
  wsBA.getCell(`A${r}`).value = 'Status Kelayakan';
  wsBA.getCell(`A${r}`).font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: NAVY } };
  wsBA.getCell(`A${r}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SLATE_LIGHT } };
  wsBA.getCell(`A${r}`).alignment = { vertical: 'middle', indent: 1 };
  wsBA.getCell(`C${r}`).value = state.conclusionStatus || 'LULUS / LAYAK OPERASI';
  wsBA.getCell(`C${r}`).font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: isPass ? GREEN_TXT : RED_TXT } };
  wsBA.getCell(`C${r}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isPass ? GREEN_BG : RED_BG } };
  wsBA.getCell(`C${r}`).alignment = { vertical: 'middle', indent: 1 };
  for (let c = 1; c <= 6; c++) wsBA.getCell(r, c).border = THIN_BORDER;
  r++;

  wsBA.mergeCells(`A${r}:B${r}`);
  wsBA.mergeCells(`C${r}:F${r}`);
  wsBA.getRow(r).height = 34;
  wsBA.getCell(`A${r}`).value = 'Uraian Kesimpulan';
  wsBA.getCell(`A${r}`).font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: NAVY } };
  wsBA.getCell(`A${r}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SLATE_LIGHT } };
  wsBA.getCell(`A${r}`).alignment = { vertical: 'middle', indent: 1 };
  wsBA.getCell(`C${r}`).value = state.conclusionNote || '-';
  wsBA.getCell(`C${r}`).font = { name: 'Segoe UI', size: 9, color: { argb: SLATE_DARK } };
  wsBA.getCell(`C${r}`).alignment = { vertical: 'middle', wrapText: true };
  for (let c = 1; c <= 6; c++) wsBA.getCell(r, c).border = THIN_BORDER;
  r++;

  const lampiranList = [
    `1. Form Hasil Uji Tahanan Isolasi / Megger Test (No: ${meggerNo})`,
    '2. Dokumentasi Foto Pengujian Lapangan'
  ];
  if (state.includeGrounding) lampiranList.push('3. Data Hasil Pengujian Pembumian (Grounding Test)');
  wsBA.mergeCells(`A${r}:B${r}`);
  wsBA.mergeCells(`C${r}:F${r}`);
  wsBA.getRow(r).height = state.includeGrounding ? 44 : 32;
  wsBA.getCell(`A${r}`).value = 'Lampiran';
  wsBA.getCell(`A${r}`).font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: NAVY } };
  wsBA.getCell(`A${r}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SLATE_LIGHT } };
  wsBA.getCell(`A${r}`).alignment = { vertical: 'middle', indent: 1 };
  wsBA.getCell(`C${r}`).value = lampiranList.join('\n');
  wsBA.getCell(`C${r}`).font = { name: 'Segoe UI', size: 9, color: { argb: SLATE_DARK } };
  wsBA.getCell(`C${r}`).alignment = { vertical: 'middle', wrapText: true };
  for (let c = 1; c <= 6; c++) wsBA.getCell(r, c).border = THIN_BORDER;
  r += 2;

  wsBA.mergeCells(`A${r}:F${r}`);
  wsBA.getRow(r).height = 24;
  Object.assign(wsBA.getCell(`A${r}`), {
    value: 'Demikian Berita Acara pemeriksaan dan pengujian ini dibuat dengan sebenarnya untuk dapat dipergunakan sebagaimana mestinya.',
    font: { name: 'Segoe UI', size: 9.2, italic: true, color: { argb: SLATE_MID } },
    alignment: { horizontal: 'left', vertical: 'middle', wrapText: true }
  });
  r += 2;

  addSignatureBlock(wsBA, wb, r, 6, state, cfg);

  // =========================================================================
  // SHEET 2: HASIL UJI MEGGER
  // =========================================================================
  const wsM = wb.addWorksheet('Hasil Uji Megger', {
    views: [{ showGridLines: true }],
    pageSetup: {
      paperSize: 9,
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.4, right: 0.4, top: 0.4, bottom: 0.45, header: 0.2, footer: 0.2 }
    }
  });
  wsM.columns = [
    { width: 6 },   // A: No
    { width: 22 },  // B: Group / Panel
    { width: 15 },  // C: Sub-Area
    { width: 19 },  // D: Jenis Kabel
    { width: 13 },  // E: Titik Ukur
    { width: 13 },  // F: Hasil Ukur
    { width: 9 },   // G: Satuan
    { width: 14 }   // H: Kategori
  ];

  let rm = addKopSurat(wsM, wb, cfg, 8, state.customLogo);

  wsM.mergeCells(`A${rm}:H${rm}`);
  wsM.getRow(rm).height = 22;
  Object.assign(wsM.getCell(`A${rm}`), {
    value: 'FORM HASIL PENGUJIAN TAHANAN ISOLASI (MEGGER TEST)',
    font: { name: 'Segoe UI', size: 12, bold: true, color: { argb: NAVY } },
    alignment: { horizontal: 'center', vertical: 'middle' },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: BLUE_BG } }
  });
  rm++;

  wsM.mergeCells(`A${rm}:H${rm}`);
  wsM.getRow(rm).height = 17;
  Object.assign(wsM.getCell(`A${rm}`), {
    value: `Nomor: ${meggerNo}  •  Sistem: ${state.phaseType || '-'}  •  Tegangan Uji: ${state.testVoltage || '-'} DC`,
    font: { name: 'Segoe UI', size: 9, bold: true, color: { argb: SLATE_DARK } },
    alignment: { horizontal: 'center', vertical: 'middle' },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: BLUE_BG } }
  });
  rm += 2;

  const metaRows = [
    ['Project / Lokasi', state.location || '-', 'Tanggal Test', tanggalStr || '-'],
    ['Alat Ukur', meterStr || '-', 'Status Akhir', state.conclusionStatus || '-']
  ];
  metaRows.forEach((mr) => {
    wsM.mergeCells(`A${rm}:B${rm}`);
    wsM.mergeCells(`C${rm}:D${rm}`);
    wsM.mergeCells(`F${rm}:H${rm}`);
    wsM.getRow(rm).height = 19;
    wsM.getCell(`A${rm}`).value = mr[0];
    wsM.getCell(`A${rm}`).font = { name: 'Segoe UI', size: 8.5, bold: true, color: { argb: NAVY } };
    wsM.getCell(`A${rm}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SLATE_LIGHT } };
    wsM.getCell(`A${rm}`).alignment = { vertical: 'middle', indent: 1 };

    wsM.getCell(`C${rm}`).value = mr[1];
    wsM.getCell(`C${rm}`).font = { name: 'Segoe UI', size: 8.5, color: { argb: SLATE_DARK } };
    wsM.getCell(`C${rm}`).alignment = { vertical: 'middle', wrapText: true };

    wsM.getCell(`E${rm}`).value = mr[2];
    wsM.getCell(`E${rm}`).font = { name: 'Segoe UI', size: 8.5, bold: true, color: { argb: NAVY } };
    wsM.getCell(`E${rm}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SLATE_LIGHT } };
    wsM.getCell(`E${rm}`).alignment = { vertical: 'middle', indent: 1 };

    wsM.getCell(`F${rm}`).value = mr[3];
    wsM.getCell(`F${rm}`).font = {
      name: 'Segoe UI',
      size: 8.5,
      bold: mr[2] === 'Status Akhir',
      color: { argb: mr[2] === 'Status Akhir' ? (isPass ? GREEN_TXT : RED_TXT) : SLATE_DARK }
    };
    if (mr[2] === 'Status Akhir') {
      wsM.getCell(`F${rm}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isPass ? GREEN_BG : RED_BG } };
    }
    wsM.getCell(`F${rm}`).alignment = { vertical: 'middle', indent: 1 };
    for (let c = 1; c <= 8; c++) wsM.getCell(rm, c).border = THIN_BORDER;
    rm++;
  });

  rm++;
  const headerRowIdx = rm;
  const headers = ['No', 'Group / Panel', 'Sub-Area', 'Jenis & Ukuran Kabel', 'Titik Ukur', 'Hasil Ukur', 'Satuan', 'Kategori'];
  wsM.getRow(headerRowIdx).height = 22;
  headers.forEach((h, i) => {
    const cell = wsM.getCell(headerRowIdx, i + 1);
    cell.value = h;
    cell.font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: 'FFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = THIN_BORDER;
  });
  rm++;

  const firstDataRow = rm;
  let rowCounter = 0;
  groups.forEach((grp, gIdx) => {
    const cable = grp.cableType === 'Lainnya (Ketik Manual)' ? (grp.cableCustom || '-') : (grp.cableType || '-');
    const items = Array.isArray(grp.items) ? grp.items : [];
    const grpStartRow = rm;
    const catCol = categoryColors(grp.category);

    items.forEach((pt, pIdx) => {
      const parsed = parseMeggerDisplay(pt.measuredValue);
      const isAlt = rowCounter % 2 === 1;
      wsM.getRow(rm).height = 19;

      const vals = [
        pIdx === 0 ? gIdx + 1 : '',
        pIdx === 0 ? (grp.groupName || '-') : '',
        pIdx === 0 ? (grp.subArea || '-') : '',
        pIdx === 0 ? cable : '',
        pt.pointName || '-',
        parsed.value,
        parsed.unit,
        pIdx === 0 ? (grp.category || '-') : ''
      ];

      vals.forEach((v, cIdx) => {
        const cell = wsM.getCell(rm, cIdx + 1);
        cell.value = v;
        cell.font = { name: 'Segoe UI', size: 8.8, bold: cIdx === 5 || cIdx === 7, color: { argb: SLATE_DARK } };
        cell.border = THIN_BORDER;
        if (isAlt && cIdx >= 4 && cIdx <= 6) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA } };
        }
        if (cIdx === 0 || cIdx === 4 || cIdx === 6 || cIdx === 7) {
          cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        } else if (cIdx === 5) {
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
        } else {
          cell.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };
        }
      });

      rm++;
      rowCounter++;
    });

    if (items.length > 1) {
      const grpEndRow = rm - 1;
      ['A', 'B', 'C', 'D', 'H'].forEach((col) => {
        wsM.mergeCells(`${col}${grpStartRow}:${col}${grpEndRow}`);
      });
    }
    if (items.length > 0) {
      const catCell = wsM.getCell(`H${grpStartRow}`);
      catCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: catCol.bg } };
      catCell.font = { name: 'Segoe UI', size: 8.8, bold: true, color: { argb: catCol.fg } };
    }
  });

  if (rowCounter > 0) {
    const lastDataRow = rm - 1;
    wsM.mergeCells(`A${rm}:E${rm}`);
    wsM.getRow(rm).height = 20;
    const totLbl = wsM.getCell(`A${rm}`);
    totLbl.value = 'TOTAL TITIK PENGUKURAN TERISI';
    totLbl.font = { name: 'Segoe UI', size: 8.8, bold: true, color: { argb: NAVY } };
    totLbl.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SLATE_LIGHT } };
    totLbl.alignment = { horizontal: 'right', vertical: 'middle' };

    const totVal = wsM.getCell(`F${rm}`);
    totVal.value = { formula: `COUNTA(F${firstDataRow}:F${lastDataRow})` };
    totVal.font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: NAVY } };
    totVal.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BLUE_BG } };
    totVal.alignment = { horizontal: 'center', vertical: 'middle' };

    wsM.mergeCells(`G${rm}:H${rm}`);
    const totUnit = wsM.getCell(`G${rm}`);
    totUnit.value = `Titik (dari ${rowCounter})`;
    totUnit.font = { name: 'Segoe UI', size: 8.5, color: { argb: SLATE_MID } };
    totUnit.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SLATE_LIGHT } };
    totUnit.alignment = { horizontal: 'center', vertical: 'middle' };

    for (let c = 1; c <= 8; c++) wsM.getCell(rm, c).border = THIN_BORDER;
    rm += 2;
  }

  addSignatureBlock(wsM, wb, rm, 8, state, cfg);
  wsM.pageSetup.printTitlesRow = `1:${headerRowIdx}`;

  // =========================================================================
  // SHEET 3: DATA GROUNDING (OPSIONAL — JIKA DICENTANG)
  // =========================================================================
  if (state.includeGrounding) {
    const wsG = wb.addWorksheet('Data Grounding', {
      views: [{ showGridLines: true }],
      pageSetup: {
        paperSize: 9,
        orientation: 'portrait',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 1,
        margins: { left: 0.45, right: 0.45, top: 0.45, bottom: 0.45, header: 0.2, footer: 0.2 }
      }
    });
    wsG.columns = [
      { width: 7 }, { width: 32 }, { width: 15 }, { width: 15 }, { width: 16 }, { width: 18 }
    ];

    let rg = addKopSurat(wsG, wb, cfg, 6, state.customLogo);

    wsG.mergeCells(`A${rg}:F${rg}`);
    wsG.getRow(rg).height = 22;
    Object.assign(wsG.getCell(`A${rg}`), {
      value: 'HASIL PENGUJIAN TAHANAN PEMBUMIAN (GROUNDING TEST)',
      font: { name: 'Segoe UI', size: 12, bold: true, color: { argb: NAVY } },
      alignment: { horizontal: 'center', vertical: 'middle' },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: BLUE_BG } }
    });
    rg += 2;

    const gMeta = [
      ['Project / Lokasi', state.location || '-', 'Tanggal', tanggalStr || '-'],
      ['Alat Earth Tester', state.groundingMeter || '-', 'Metode Uji', state.groundingMethod || '-']
    ];
    gMeta.forEach((gm) => {
      wsG.mergeCells(`A${rg}:B${rg}`);
      wsG.mergeCells(`E${rg}:F${rg}`);
      wsG.getRow(rg).height = 20;
      wsG.getCell(`A${rg}`).value = gm[0];
      wsG.getCell(`A${rg}`).font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: NAVY } };
      wsG.getCell(`A${rg}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SLATE_LIGHT } };
      wsG.getCell(`A${rg}`).alignment = { vertical: 'middle', indent: 1 };
      wsG.getCell(`C${rg}`).value = gm[1];
      wsG.getCell(`C${rg}`).font = { name: 'Segoe UI', size: 9, color: { argb: SLATE_DARK } };
      wsG.getCell(`C${rg}`).alignment = { vertical: 'middle', wrapText: true };
      wsG.getCell(`D${rg}`).value = gm[2];
      wsG.getCell(`D${rg}`).font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: NAVY } };
      wsG.getCell(`D${rg}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SLATE_LIGHT } };
      wsG.getCell(`D${rg}`).alignment = { vertical: 'middle', indent: 1 };
      wsG.getCell(`E${rg}`).value = gm[3];
      wsG.getCell(`E${rg}`).font = { name: 'Segoe UI', size: 9, color: { argb: SLATE_DARK } };
      wsG.getCell(`E${rg}`).alignment = { vertical: 'middle', wrapText: true };
      for (let c = 1; c <= 6; c++) wsG.getCell(rg, c).border = THIN_BORDER;
      rg++;
    });

    rg++;
    const gHeaders = ['No', 'Titik Pengukuran / Bak Kontrol', 'Hasil Ukur (Ω)', 'Batas Maks. (Ω)', 'Status', 'Keterangan'];
    wsG.getRow(rg).height = 22;
    gHeaders.forEach((h, i) => {
      const cell = wsG.getCell(rg, i + 1);
      cell.value = h;
      cell.font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: 'FFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
      cell.border = THIN_BORDER;
    });
    rg++;

    const gItems = Array.isArray(state.groundingItems) ? state.groundingItems : [];
    gItems.forEach((gi, idx) => {
      wsG.getRow(rg).height = 21;
      const rawV = String(gi.value || '').trim();
      const numV = rawV !== '' && !Number.isNaN(Number(rawV.replace(',', '.'))) ? Number(rawV.replace(',', '.')) : null;
      const limV = Number(String(gi.limit || '5').replace(',', '.')) || 5;
      const passG = numV !== null ? numV <= limV : null;

      wsG.getCell(rg, 1).value = idx + 1;
      wsG.getCell(rg, 1).alignment = { horizontal: 'center', vertical: 'middle' };

      wsG.getCell(rg, 2).value = gi.point || '-';
      wsG.getCell(rg, 2).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };

      wsG.getCell(rg, 3).value = numV !== null ? numV : rawV;
      wsG.getCell(rg, 3).alignment = { horizontal: 'right', vertical: 'middle' };
      wsG.getCell(rg, 3).font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: SLATE_DARK } };

      wsG.getCell(rg, 4).value = limV;
      wsG.getCell(rg, 4).alignment = { horizontal: 'center', vertical: 'middle' };

      const stCell = wsG.getCell(rg, 5);
      stCell.value = { formula: `IF(C${rg}="","",IF(C${rg}<=D${rg},"LULUS","TIDAK LULUS"))`, result: passG === null ? '' : (passG ? 'LULUS' : 'TIDAK LULUS') };
      stCell.alignment = { horizontal: 'center', vertical: 'middle' };
      stCell.font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: passG === null ? SLATE_MID : (passG ? GREEN_TXT : RED_TXT) } };
      if (passG !== null) {
        stCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: passG ? GREEN_BG : RED_BG } };
      }

      wsG.getCell(rg, 6).value = passG === null ? '-' : (passG ? 'Memenuhi PUIL 2011' : 'Perlu perbaikan arde');
      wsG.getCell(rg, 6).alignment = { horizontal: 'left', vertical: 'middle', wrapText: true };

      for (let c = 1; c <= 6; c++) {
        const cell = wsG.getCell(rg, c);
        if (!cell.font) cell.font = { name: 'Segoe UI', size: 9, color: { argb: SLATE_DARK } };
        cell.border = THIN_BORDER;
      }
      rg++;
    });

    rg += 2;
    addSignatureBlock(wsG, wb, rg, 6, state, cfg);
  }

  // =========================================================================
  // SHEET 4: LAMPIRAN FOTO (OPSIONAL — JIKA ADA FOTO TERISI)
  // =========================================================================
  const filledPhotos = (Array.isArray(state.photos) ? state.photos : []).filter((p) => p && parseDataUrlImage(p.dataUrl));
  if (filledPhotos.length > 0) {
    const wsP = wb.addWorksheet('Lampiran Foto', {
      views: [{ showGridLines: true }],
      pageSetup: {
        paperSize: 9,
        orientation: 'portrait',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
        margins: { left: 0.45, right: 0.45, top: 0.45, bottom: 0.45, header: 0.2, footer: 0.2 }
      }
    });
    wsP.columns = [{ width: 13 }, { width: 34 }, { width: 4 }, { width: 47 }];

    let rp = addKopSurat(wsP, wb, cfg, 4, state.customLogo);
    wsP.mergeCells(`A${rp}:D${rp}`);
    wsP.getRow(rp).height = 22;
    Object.assign(wsP.getCell(`A${rp}`), {
      value: `LAMPIRAN DOKUMENTASI FOTO PENGUJIAN — ${state.location || ''}`,
      font: { name: 'Segoe UI', size: 11, bold: true, color: { argb: NAVY } },
      alignment: { horizontal: 'center', vertical: 'middle' },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: BLUE_BG } }
    });
    rp += 2;

    for (let i = 0; i < filledPhotos.length; i += 2) {
      const pLeft = filledPhotos[i];
      const pRight = filledPhotos[i + 1] || null;
      const imgRow = rp;
      const capRow = rp + 1;

      wsP.mergeCells(`A${imgRow}:B${imgRow}`);
      wsP.mergeCells(`A${capRow}:B${capRow}`);
      wsP.getRow(imgRow).height = 148;
      wsP.getRow(capRow).height = 22;

      const imgL = parseDataUrlImage(pLeft.dataUrl);
      if (imgL) {
        const idL = wb.addImage({ buffer: imgL.buffer, extension: imgL.extension });
        wsP.addImage(idL, {
          tl: { col: 0.12, row: imgRow - 0.92 },
          ext: { width: 295, height: 182 }
        });
      }
      wsP.getCell(`A${capRow}`).value = `Foto ${i + 1}: ${pLeft.title || ''}`;
      wsP.getCell(`A${capRow}`).font = { name: 'Segoe UI', size: 8.5, bold: true, color: { argb: NAVY } };
      wsP.getCell(`A${capRow}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SLATE_LIGHT } };
      wsP.getCell(`A${capRow}`).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      wsP.getCell(`A${imgRow}`).border = THIN_BORDER;
      wsP.getCell(`B${imgRow}`).border = THIN_BORDER;
      wsP.getCell(`A${capRow}`).border = THIN_BORDER;
      wsP.getCell(`B${capRow}`).border = THIN_BORDER;

      if (pRight) {
        const imgR = parseDataUrlImage(pRight.dataUrl);
        if (imgR) {
          const idR = wb.addImage({ buffer: imgR.buffer, extension: imgR.extension });
          wsP.addImage(idR, {
            tl: { col: 3.06, row: imgRow - 0.92 },
            ext: { width: 295, height: 182 }
          });
        }
        wsP.getCell(`D${capRow}`).value = `Foto ${i + 2}: ${pRight.title || ''}`;
        wsP.getCell(`D${capRow}`).font = { name: 'Segoe UI', size: 8.5, bold: true, color: { argb: NAVY } };
        wsP.getCell(`D${capRow}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SLATE_LIGHT } };
        wsP.getCell(`D${capRow}`).alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
        wsP.getCell(`D${imgRow}`).border = THIN_BORDER;
        wsP.getCell(`D${capRow}`).border = THIN_BORDER;
      }

      rp += 3;
    }
  }

  return wb;
}

module.exports = { buildExcelWorkbook };
