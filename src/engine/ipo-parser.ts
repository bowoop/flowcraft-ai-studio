import type { IpoPayload, IpoRow, ParseError } from '@/types/flow';

export const DEFAULT_IPO_DSL = `@mode ipo
@headers INPUT | PROSES | OUTPUT

=== row_cmc
FROM: none
INPUT:
  Tangkai eceng gondok, toluena-etanol,
  H₂O₂, NaOH, Na-kloroasetat,
  isopropanol, metanol, asam asetat
PROSES: Sintesis CMC Eceng Gondok
  Isolasi selulosa, alkalisasi (1 jam), eterifikasi 55°C (3 jam), netralisasi & pengeringan oven
OUTPUT: CMC Eceng Gondok

=== row_ka
FROM: none
INPUT:
  Tempurung kelapa,
  HCl 2 M, akuades
PROSES: Pembuatan Karbon Aktif Tempurung Kelapa
  Karbonisasi 700°C (4 jam), aktivasi HCl 2 M (24 jam), pengeringan 100°C & *ball mill* (300 rpm, 3 jam)
OUTPUT: Serbuk Karbon Aktif

=== row_hidrogel
FROM: row_cmc, row_ka
INPUT:
  CMC, Karbon Aktif & SiO₂,
  PVA, Alginat, CaCl₂, akuades
PROSES: Sintesis Hidrogel Biokomposit (Variasi H0–H4)
  1. **Variasi KA:SiO₂:** H0 (0:0), H1 (0:20), H2 (20:0), H3 (10:10), H4 (15:5) g
  2. **Kondisi:** PVA 90°C, campur 80°C (300 rpm), CaCl₂ (6 jam), beku −20°C & *freeze drying*
OUTPUT: Hidrogel Biokomposit Berpori (H0–H4)

=== row_uji
FROM: row_hidrogel
INPUT:
  Hidrogel H0–H4,
  Metilen Biru, akuades
PROSES: Uji Performa Adsorpsi, Daya Serap Air & Porositas
  1. **Adsorpsi MB:** waktu kontak 30, 60, 90, 120 mnt, pengukuran UV-Vis (λ = 664 nm)
  2. **Daya Serap Air & Porositas:** rendam akuades 30 & 60 mnt (suhu ruang)
OUTPUT: Hidrogel Terbaik (H0–H4)
BADGE: Memenuhi Tujuan 1 & 2

=== row_karakterisasi
FROM: row_uji
INPUT:
  Hidrogel Terbaik,
  HCl 0,5 M, akuades
PROSES: Karakterisasi & Uji Regenerasi (Reusability)
  1. **FTIR & SEM-EDX** (sebelum dan sesudah adsorpsi metilen biru)
  2. **Regenerasi:** desorpsi HCl 0,5 M (*rotary shaker* 60 mnt), bilas & adsorpsi ulang (**4 siklus**)
OUTPUT: Data FTIR, SEM-EDX & Retensi Adsorpsi
BADGE: Memenuhi Tujuan 3 & 4`;

export function detectDslMode(text: string): 'iso' | 'ipo' {
  const firstLines = text.split(/\r?\n/).slice(0, 10);
  for (const line of firstLines) {
    const t = line.trim().toLowerCase();
    if (t === '@mode ipo' || t.startsWith('@headers ') || t.startsWith('=== ')) {
      return 'ipo';
    }
  }
  return 'iso';
}

export interface ParsedIpoResult {
  headers: [string, string, string];
  rows: IpoRow[];
  parseErrors: ParseError[];
}

export function parseIpoDsl(text: string): ParsedIpoResult {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const parseErrors: ParseError[] = [];
  let headers: [string, string, string] = ['INPUT', 'PROSES', 'OUTPUT'];
  const rows: IpoRow[] = [];

  let currentRow: IpoRow | null = null;
  let activeField: 'input' | 'processBody' | 'output' | null = null;
  const usedIds = new Set<string>();

  const flushRow = () => {
    if (!currentRow) return;
    currentRow.input = currentRow.input.trim();
    currentRow.processTitle = currentRow.processTitle.trim() || 'Proses';
    currentRow.processBody = currentRow.processBody.trim();
    currentRow.output = currentRow.output.trim();
    if (currentRow.outputBadge !== undefined) {
      currentRow.outputBadge = currentRow.outputBadge.trim() || undefined;
    }
    rows.push(currentRow);
    currentRow = null;
    activeField = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!trimmed || trimmed.startsWith('//')) {
      continue;
    }

    if (trimmed.toLowerCase().startsWith('@mode')) {
      continue;
    }

    if (trimmed.toLowerCase().startsWith('@headers')) {
      const rest = trimmed.slice(8).trim();
      const parts = rest.split('|').map((p) => p.trim()).filter(Boolean);
      if (parts.length === 3) {
        headers = [parts[0], parts[1], parts[2]];
      } else {
        parseErrors.push({
          line: i + 1,
          message: '@headers expects 3 column titles separated by "|".',
          severity: 'warning',
        });
      }
      continue;
    }

    // Start of a new row block: "=== row_id"
    if (trimmed.startsWith('===')) {
      flushRow();
      let rawId = trimmed.slice(3).trim().replace(/[^A-Za-z0-9_-]/g, '_');
      if (!rawId) {
        rawId = `row_${rows.length + 1}`;
      }
      if (usedIds.has(rawId)) {
        let c = 2;
        while (usedIds.has(`${rawId}_${c}`)) c++;
        rawId = `${rawId}_${c}`;
      }
      usedIds.add(rawId);

      currentRow = {
        id: rawId,
        input: '',
        processTitle: '',
        processBody: '',
        output: '',
      };
      activeField = null;
      continue;
    }

    if (!currentRow) {
      // Auto-start a row if user typed INPUT:/PROSES: without === header
      const autoId = `row_${rows.length + 1}`;
      usedIds.add(autoId);
      currentRow = {
        id: autoId,
        input: '',
        processTitle: '',
        processBody: '',
        output: '',
      };
    }

    if (/^FROM:/i.test(trimmed)) {
      const val = trimmed.slice(5).trim();
      if (!val || val.toLowerCase() === 'none') {
        currentRow.connectFrom = [];
      } else {
        currentRow.connectFrom = val
          .split(',')
          .map((s) => s.trim().replace(/^#/, ''))
          .filter(Boolean);
      }
      activeField = null;
      continue;
    }

    if (/^INPUT:/i.test(trimmed)) {
      const inline = trimmed.slice(6).trim();
      currentRow.input = inline;
      activeField = 'input';
      continue;
    }

    if (/^PROSES:/i.test(trimmed) || /^PROCESS:/i.test(trimmed)) {
      const colonIdx = trimmed.indexOf(':');
      const inline = trimmed.slice(colonIdx + 1).trim();
      currentRow.processTitle = inline;
      activeField = 'processBody';
      continue;
    }

    if (/^OUTPUT:/i.test(trimmed)) {
      const inline = trimmed.slice(7).trim();
      currentRow.output = inline;
      activeField = 'output';
      continue;
    }

    if (/^BADGE:/i.test(trimmed)) {
      currentRow.outputBadge = trimmed.slice(6).trim();
      activeField = null;
      continue;
    }

    // Continuation line for active multi-line section
    if (activeField === 'input') {
      currentRow.input = currentRow.input
        ? `${currentRow.input}\n${trimmed}`
        : trimmed;
    } else if (activeField === 'processBody') {
      currentRow.processBody = currentRow.processBody
        ? `${currentRow.processBody}\n${trimmed}`
        : trimmed;
    } else if (activeField === 'output') {
      currentRow.output = currentRow.output
        ? `${currentRow.output}\n${trimmed}`
        : trimmed;
    } else {
      parseErrors.push({
        line: i + 1,
        message: `Unrecognized line "${trimmed.slice(0, 28)}". Expected INPUT:, PROSES:, OUTPUT:, BADGE:, or FROM:.`,
        severity: 'warning',
      });
    }
  }

  flushRow();

  // Default connectFrom: if undefined on row index > 0, connect from previous row
  const resolvedRows = rows.map((row, idx) => {
    if (row.connectFrom === undefined) {
      return {
        ...row,
        connectFrom: idx > 0 ? [rows[idx - 1].id] : [],
      };
    }
    return row;
  });

  // Validate connectFrom references
  const rowIdSet = new Set(resolvedRows.map((r) => r.id));
  for (const row of resolvedRows) {
    if (row.connectFrom) {
      for (const ref of row.connectFrom) {
        if (!rowIdSet.has(ref)) {
          parseErrors.push({
            line: 1,
            message: `Row "${row.id}" references missing FROM id "${ref}".`,
            severity: 'warning',
          });
        }
      }
    }
  }

  return { headers, rows: resolvedRows, parseErrors };
}

export function serializeIpoToDsl(payload: IpoPayload): string {
  const [h1, h2, h3] = payload.headers ?? ['INPUT', 'PROSES', 'OUTPUT'];
  const lines: string[] = [
    '@mode ipo',
    `@headers ${h1} | ${h2} | ${h3}`,
    '',
  ];

  payload.rows.forEach((row, idx) => {
    const safeId = row.id.replace(/[^A-Za-z0-9_-]/g, '_') || `row_${idx + 1}`;
    lines.push(`=== ${safeId}`);

    if (row.connectFrom && row.connectFrom.length > 0) {
      lines.push(`FROM: ${row.connectFrom.join(', ')}`);
    } else {
      lines.push('FROM: none');
    }

    lines.push('INPUT:');
    for (const ln of (row.input || '-').split('\n')) {
      lines.push(`  ${ln.trim()}`);
    }

    lines.push(`PROSES: ${row.processTitle.trim() || 'Proses'}`);
    if (row.processBody?.trim()) {
      for (const ln of row.processBody.split('\n')) {
        lines.push(`  ${ln.trim()}`);
      }
    }

    lines.push(`OUTPUT: ${(row.output || '-').replace(/\n/g, ' ').trim()}`);
    if (row.outputBadge?.trim()) {
      lines.push(`BADGE: ${row.outputBadge.trim()}`);
    }
    lines.push('');
  });

  return lines.join('\n').trim();
}
