import ExcelJS from 'exceljs';
import * as XLSX from 'xlsx';
import type {RecipientRecord} from '../types';

function formatExcelTime(ts: number): string {
  if (!ts) return '-';
  return new Date(ts).toLocaleString('id-ID', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function localDateTag(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function photoExtension(dataUrl: string): 'jpeg' | 'png' | 'gif' | '' {
  const match = /^data:image\/([a-zA-Z0-9+.-]+);/.exec(dataUrl || '');
  const type = match ? match[1].toLowerCase() : 'jpeg';
  if (type === 'png') return 'png';
  if (type === 'gif') return 'gif';
  if (type === 'jpg' || type === 'jpeg') return 'jpeg';
  return '';
}

function photoBase64(dataUrl: string): string {
  const comma = dataUrl.indexOf(',');
  return comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
}

function getImageDimensions(src: string): Promise<{width: number; height: number}> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () =>
      resolve({
        width: img.naturalWidth || 1,
        height: img.naturalHeight || 1,
      });
    img.onerror = () => resolve({width: 1, height: 1});
    img.src = src;
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Foto tidak dapat dimuat'));
    img.src = src;
  });
}

async function preparePhotoForExcel(
  dataUrl: string
): Promise<{dataUrl: string; width: number; height: number}> {
  const extension = photoExtension(dataUrl);
  const dims = await getImageDimensions(dataUrl);
  const approxBytes = (dataUrl.length * 3) / 4;
  const supported = extension === 'jpeg' || extension === 'png' || extension === 'gif';
  const alreadySmall = dims.width <= 720 && dims.height <= 720 && approxBytes <= 180000;

  if (supported && alreadySmall && dims.width > 1 && dims.height > 1) {
    return {dataUrl, width: dims.width, height: dims.height};
  }

  const maxSize = 720;
  const scale = Math.min(maxSize / dims.width, maxSize / dims.height, 1);
  const width = Math.max(1, Math.round(dims.width * scale));
  const height = Math.max(1, Math.round(dims.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak tersedia');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  const img = await loadImageElement(dataUrl);
  ctx.drawImage(img, 0, 0, width, height);

  const normalized = canvas.toDataURL('image/jpeg', 0.78);
  canvas.width = 0;
  canvas.height = 0;

  if (!normalized || normalized.length < 100) throw new Error('Foto gagal diproses');
  return {dataUrl: normalized, width, height};
}

async function addPhotoToWorksheet(
  workbook: ExcelJS.Workbook,
  worksheet: ExcelJS.Worksheet,
  dataUrl: string,
  rowNumber: number,
  rowHeightPt: number
): Promise<boolean> {
  try {
    const prepared = await preparePhotoForExcel(dataUrl);
    const extension = photoExtension(prepared.dataUrl);
    if (!extension || prepared.width <= 1 || prepared.height <= 1) return false;

    const maxSize = 170;
    const scale = Math.min(maxSize / prepared.width, maxSize / prepared.height, 1);
    const width = Math.max(1, Math.round(prepared.width * scale));
    const height = Math.max(1, Math.round(prepared.height * scale));

    const imageId = workbook.addImage({
      base64: photoBase64(prepared.dataUrl),
      extension,
    });

    const cellWidthPx = 201;
    const cellHeightPx = (rowHeightPt || 146) * (96 / 72);
    const offsetX = Math.max(4, (cellWidthPx - width) / 2);
    const offsetY = Math.max(4, (cellHeightPx - height) / 2);
    const emuPerPx = 9525;

    worksheet.addImage(imageId, {
      tl: {
        col: 2,
        nativeCol: 2,
        nativeColOff: Math.round(offsetX * emuPerPx),
        row: rowNumber - 1,
        nativeRow: rowNumber - 1,
        nativeRowOff: Math.round(offsetY * emuPerPx),
      } as unknown as ExcelJS.Anchor,
      ext: {width, height},
      editAs: 'oneCell',
    });
    return true;
  } catch {
    return false;
  }
}

export interface ExcelExportResult {
  photoOk: number;
  photoFail: number;
  usedBasicFallback?: boolean;
}

export async function exportRecipientsToExcel(
  ordered: RecipientRecord[],
  onProgress?: (label: string) => void
): Promise<ExcelExportResult> {
  try {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Sembako Warga';
    workbook.created = new Date();
    workbook.modified = new Date();

    const worksheet = workbook.addWorksheet('Penerima Sembako', {
      views: [{state: 'frozen', ySplit: 3, showGridLines: false}],
      pageSetup: {
        paperSize: 9,
        orientation: 'landscape',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
        horizontalCentered: true,
        printTitlesRow: '3:3',
        margins: {left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2},
      },
    });

    worksheet.properties.defaultRowHeight = 20;
    const widths = [6, 28, 28, 18, 34, 20];
    widths.forEach((width, i) => {
      worksheet.getColumn(i + 1).width = width;
    });

    const COLORS = {
      emeraldDark: 'FF065F46',
      emeraldSoft: 'FFD1FAE5',
      amberSoft: 'FFFEF3C7',
      amberDark: 'FFB45309',
      slate800: 'FF1E293B',
      slate700: 'FF334155',
      slate500: 'FF64748B',
      slate400: 'FF94A3B8',
      border: 'FFE2E8F0',
      zebra: 'FFF8FAFC',
      white: 'FFFFFFFF',
    };

    const border: Partial<ExcelJS.Borders> = {
      top: {style: 'thin', color: {argb: COLORS.border}},
      left: {style: 'thin', color: {argb: COLORS.border}},
      bottom: {style: 'thin', color: {argb: COLORS.border}},
      right: {style: 'thin', color: {argb: COLORS.border}},
    };

    worksheet.mergeCells('A1:F1');
    const titleCell = worksheet.getCell('A1');
    titleCell.value = 'LAPORAN DATA PENERIMA SEMBAKO';
    titleCell.font = {name: 'Calibri', size: 16, bold: true, color: {argb: COLORS.emeraldDark}};
    titleCell.alignment = {horizontal: 'center', vertical: 'middle'};
    worksheet.getRow(1).height = 30;

    const total = ordered.length;
    const received = ordered.filter((r) => r.status === 'sudah').length;
    const pending = total - received;
    const totalPhotos = ordered.filter((item) => Boolean(item.photo)).length;
    const printedAt = new Date().toLocaleString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    worksheet.mergeCells('A2:F2');
    const subtitleCell = worksheet.getCell('A2');
    subtitleCell.value = `Dicetak: ${printedAt}   |   Total: ${total}   |   Sudah: ${received}   |   Belum: ${pending}   |   Foto: ${totalPhotos}`;
    subtitleCell.font = {name: 'Calibri', size: 10, italic: true, color: {argb: COLORS.slate500}};
    subtitleCell.alignment = {horizontal: 'center', vertical: 'middle'};
    worksheet.getRow(2).height = 18;

    const headers = [
      'No',
      'Nama Penerima',
      'Dokumentasi Foto',
      'Status Penyaluran',
      'Catatan',
      'Waktu Pencatatan',
    ];
    const headerRow = worksheet.getRow(3);
    headerRow.height = 34;
    headers.forEach((label, i) => {
      const cell = headerRow.getCell(i + 1);
      cell.value = label;
      cell.fill = {type: 'pattern', pattern: 'solid', fgColor: {argb: COLORS.emeraldDark}};
      cell.font = {name: 'Calibri', size: 11, bold: true, color: {argb: 'FFFFFFFF'}};
      cell.alignment = {horizontal: 'center', vertical: 'middle', wrapText: true};
      cell.border = {
        top: {style: 'thin', color: {argb: 'FF0F766E'}},
        left: {style: 'thin', color: {argb: 'FF0F766E'}},
        bottom: {style: 'thin', color: {argb: 'FF0F766E'}},
        right: {style: 'thin', color: {argb: 'FF0F766E'}},
      };
    });

    const dataStartRow = 4;
    let photoOk = 0;
    let photoFail = 0;

    for (let i = 0; i < ordered.length; i++) {
      const item = ordered[i];
      const rowNumber = dataStartRow + i;
      const row = worksheet.getRow(rowNumber);
      const isReceived = item.status === 'sudah';
      const noteText = String(item.note || '').trim();

      row.getCell(1).value = i + 1;
      row.getCell(2).value = item.name;
      row.getCell(4).value = isReceived ? 'Sudah Diterima' : 'Belum Diterima';
      row.getCell(5).value = noteText || '-';
      row.getCell(6).value = formatExcelTime(item.updatedAt || item.createdAt);

      const noteLines = noteText
        ? noteText
            .split('\n')
            .reduce((totalLines, line) => totalLines + Math.max(1, Math.ceil(line.length / 38)), 0)
        : 1;
      let rowHeight = Math.max(32, noteLines * 15 + 10);
      if (item.photo) rowHeight = Math.max(rowHeight, 146);
      row.height = Math.min(rowHeight, 260);

      for (let c = 1; c <= 6; c++) {
        const cell = row.getCell(c);
        cell.border = border;
        cell.alignment = {horizontal: 'center', vertical: 'middle', wrapText: true};
        cell.font = {name: 'Calibri', size: 10, color: {argb: COLORS.slate700}};
        if (c !== 4) {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: {argb: i % 2 === 0 ? COLORS.white : COLORS.zebra},
          };
        }
      }

      row.getCell(1).font = {name: 'Calibri', size: 10, bold: true, color: {argb: COLORS.slate500}};
      row.getCell(2).alignment = {horizontal: 'left', vertical: 'middle', wrapText: true};
      row.getCell(2).font = {name: 'Calibri', size: 11, bold: true, color: {argb: COLORS.slate800}};

      const statusCell = row.getCell(4);
      statusCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: {argb: isReceived ? COLORS.emeraldSoft : COLORS.amberSoft},
      };
      statusCell.font = {
        name: 'Calibri',
        size: 10,
        bold: true,
        color: {argb: isReceived ? COLORS.emeraldDark : COLORS.amberDark},
      };

      row.getCell(5).alignment = {horizontal: 'left', vertical: 'middle', wrapText: true};
      row.getCell(6).font = {name: 'Calibri', size: 10, color: {argb: COLORS.slate500}};

      const photoCell = row.getCell(3);
      if (item.photo) {
        const added = await addPhotoToWorksheet(workbook, worksheet, item.photo, rowNumber, row.height);
        if (added) {
          photoOk++;
        } else {
          photoFail++;
          photoCell.value = 'Foto gagal';
          photoCell.font = {name: 'Calibri', size: 9, italic: true, color: {argb: COLORS.slate400}};
        }
        if ((photoOk + photoFail) % 3 === 0 && photoOk + photoFail < totalPhotos) {
          onProgress?.(`Foto ${photoOk + photoFail}/${totalPhotos}...`);
        }
      } else {
        photoCell.value = '—';
        photoCell.font = {name: 'Calibri', size: 10, italic: true, color: {argb: COLORS.slate400}};
      }
    }

    const lastRow = dataStartRow + ordered.length - 1;
    worksheet.autoFilter = {
      from: {row: 3, column: 1},
      to: {row: lastRow, column: 6},
    };
    worksheet.headerFooter = {
      oddFooter: '&C&"Calibri,Italic"&8Dicetak dari Aplikasi Sembako Warga',
    };

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Data_Penerima_Sembako_${localDateTag()}.xlsx`;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);

    return {photoOk, photoFail};
  } catch {
    // Fallback ke SheetJS dasar bila perangkat kesulitan merender workbook bergambar
    const rows = ordered.map((item, idx) => ({
      No: idx + 1,
      'Nama Penerima': item.name,
      'Dokumentasi Foto': item.photo ? 'Ada Foto' : 'Tidak Ada',
      'Status Penyaluran': item.status === 'sudah' ? 'Sudah Diterima' : 'Belum Diterima',
      Catatan: String(item.note || '').trim() || '-',
      'Waktu Pencatatan': formatExcelTime(item.updatedAt || item.createdAt),
    }));

    const headers = [
      'No',
      'Nama Penerima',
      'Dokumentasi Foto',
      'Status Penyaluran',
      'Catatan',
      'Waktu Pencatatan',
    ];
    const worksheet = XLSX.utils.json_to_sheet(rows, {header: headers});
    worksheet['!cols'] = [{wch: 6}, {wch: 28}, {wch: 16}, {wch: 18}, {wch: 36}, {wch: 22}];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Penerima Sembako');
    XLSX.writeFile(workbook, `Data_Penerima_Sembako_${localDateTag()}.xlsx`);

    return {photoOk: 0, photoFail: 0, usedBasicFallback: true};
  }
}
