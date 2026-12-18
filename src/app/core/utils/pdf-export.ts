export interface PdfBarisTransaksi {
  tanggal: string;
  jenis: string;
  kategori: string;
  dompet: string;
  catatan: string;
  nominal: string;
  isMasuk: boolean;
}

export interface PdfLaporanOpsi {
  judul: string;
  bulanLabel: string;
  totalPemasukan: string;
  totalPengeluaran: string;
  saldoBulan: string;
  baris: PdfBarisTransaksi[];
}

const A4_W = 595;
const A4_H = 842;
const MARGIN = 40;

/** Bersihkan karakter non-ASCII (mis. emoji) dan escape karakter spesial PDF */
function pdfText(input: string, maxLen = 40): string {
  const clean = input
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const cut = clean.length > maxLen ? clean.slice(0, maxLen - 3) + '...' : clean;
  return cut.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function textCmd(x: number, y: number, font: 'F1' | 'F2', size: number, text: string, rgb = '0 0 0'): string {
  return `BT /${font} ${size} Tf ${rgb} rg 1 0 0 1 ${x} ${y} Tm (${text}) Tj ET`;
}

function rectCmd(x: number, y: number, w: number, h: number, fillRgb: string, stroke = false): string {
  const op = stroke ? 'B' : 'f';
  return `${fillRgb} rg 0 0 0 RG 1 w ${x} ${y} ${w} ${h} re ${op}`;
}

function lineCmd(x1: number, y1: number, x2: number, y2: number, width = 0.6): string {
  return `0.75 0.75 0.75 RG ${width} w ${x1} ${y1} m ${x2} ${y2} l S`;
}

/**
 * Membuat file PDF 1.4 valid secara murni di browser tanpa library eksternal.
 */
export function buatLaporanPdfBlob(opsi: PdfLaporanOpsi): Blob {
  const pages: string[][] = [];
  let cmds: string[] = [];
  let y = A4_H - MARGIN;

  const tambahHeaderHalaman = (lanjut: boolean) => {
    cmds = [];
    y = A4_H - MARGIN;

    if (!lanjut) {
      // Banner judul
      cmds.push(rectCmd(MARGIN, y - 46, A4_W - MARGIN * 2, 46, '0.996 0.941 0.541', true));
      cmds.push(textCmd(MARGIN + 14, y - 22, 'F2', 16, pdfText(opsi.judul, 50)));
      cmds.push(textCmd(MARGIN + 14, y - 38, 'F1', 10, pdfText(`Periode: ${opsi.bulanLabel}`, 60)));
      y -= 62;

      // Ringkasan 3 kolom
      const boxW = (A4_W - MARGIN * 2 - 16) / 3;
      const cards = [
        { label: 'Pemasukan', val: opsi.totalPemasukan, rgb: '0.733 0.969 0.816' },
        { label: 'Pengeluaran', val: opsi.totalPengeluaran, rgb: '0.996 0.792 0.792' },
        { label: 'Selisih Bulan Ini', val: opsi.saldoBulan, rgb: '0.729 0.902 0.992' },
      ];
      cards.forEach((c, idx) => {
        const bx = MARGIN + idx * (boxW + 8);
        cmds.push(rectCmd(bx, y - 42, boxW, 42, c.rgb, true));
        cmds.push(textCmd(bx + 10, y - 16, 'F1', 8, pdfText(c.label, 25)));
        cmds.push(textCmd(bx + 10, y - 32, 'F2', 11, pdfText(c.val, 24)));
      });
      y -= 62;
    } else {
      cmds.push(textCmd(MARGIN, y - 14, 'F2', 11, pdfText(`${opsi.judul} (${opsi.bulanLabel}) - Lanjutan`, 70)));
      y -= 28;
    }

    // Header tabel
    cmds.push(rectCmd(MARGIN, y - 22, A4_W - MARGIN * 2, 22, '0.93 0.93 0.93', true));
    const hy = y - 15;
    cmds.push(textCmd(MARGIN + 6, hy, 'F2', 9, 'Tanggal'));
    cmds.push(textCmd(MARGIN + 68, hy, 'F2', 9, 'Jenis'));
    cmds.push(textCmd(MARGIN + 132, hy, 'F2', 9, 'Kategori'));
    cmds.push(textCmd(MARGIN + 225, hy, 'F2', 9, 'Dompet'));
    cmds.push(textCmd(MARGIN + 290, hy, 'F2', 9, 'Catatan'));
    cmds.push(textCmd(MARGIN + 425, hy, 'F2', 9, 'Nominal'));
    y -= 26;
  };

  tambahHeaderHalaman(false);

  for (const r of opsi.baris) {
    if (y < MARGIN + 30) {
      pages.push(cmds);
      tambahHeaderHalaman(true);
    }

    const ry = y - 14;
    const jenisRgb = r.isMasuk ? '0.08 0.50 0.24' : '0.78 0.14 0.14';
    cmds.push(textCmd(MARGIN + 6, ry, 'F1', 8.5, pdfText(r.tanggal, 12)));
    cmds.push(textCmd(MARGIN + 68, ry, 'F2', 8.5, pdfText(r.jenis, 12), jenisRgb));
    cmds.push(textCmd(MARGIN + 132, ry, 'F1', 8.5, pdfText(r.kategori || '-', 16)));
    cmds.push(textCmd(MARGIN + 225, ry, 'F1', 8.5, pdfText(r.dompet || '-', 11)));
    cmds.push(textCmd(MARGIN + 290, ry, 'F1', 8.5, pdfText(r.catatan || '-', 24)));
    cmds.push(textCmd(MARGIN + 425, ry, 'F2', 8.5, pdfText(r.nominal, 18), jenisRgb));
    cmds.push(lineCmd(MARGIN, y - 20, A4_W - MARGIN, y - 20));
    y -= 22;
  }

  pages.push(cmds);

  // Susun objek PDF 1.4
  // 1: Catalog, 2: Pages, 3: Font Regular, 4: Font Bold, 5+: Page & Content pairs
  const objects: string[] = [];
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  const pageObjIds: number[] = [];
  const baseObjId = 5;
  pages.forEach((_, idx) => {
    pageObjIds.push(baseObjId + idx * 2);
  });

  objects.push(`2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>\nendobj\n`);
  objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n');
  objects.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n');

  pages.forEach((pageCmds, idx) => {
    const pageId = baseObjId + idx * 2;
    const contentId = pageId + 1;
    const stream = pageCmds.join('\n');
    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4_W} ${A4_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );
    objects.push(`${contentId} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`);
  });

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let totalBytes = 0;

  const pushStr = (s: string) => {
    const bytes = encoder.encode(s);
    chunks.push(bytes);
    totalBytes += bytes.length;
  };

  pushStr('%PDF-1.4\n');
  for (const obj of objects) {
    offsets.push(totalBytes);
    pushStr(obj);
  }

  const xrefStart = totalBytes;
  pushStr(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`);
  for (const off of offsets) {
    pushStr(`${String(off).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);

  const merged = new Uint8Array(totalBytes);
  let pos = 0;
  for (const c of chunks) {
    merged.set(c, pos);
    pos += c.length;
  }

  return new Blob([merged], { type: 'application/pdf' });
}
