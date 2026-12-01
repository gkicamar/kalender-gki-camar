// Utilitas tanggal & jadwal (tanpa React) - dipakai App.jsx dan bisa dites langsung dengan Node.

export const MAX_REPEAT = 53; // batas jumlah jadwal per seri (setahun untuk jadwal mingguan)

const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const WARTA_DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', "Jum'at", 'Sabtu'];
const MONTH_NAMES = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const NTH_LABELS = ['pertama', 'kedua', 'ketiga', 'keempat', 'kelima'];

const parse = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const toDateStr = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const todayStr = () => toDateStr(new Date());

export const addDaysStr = (s, n) => {
  const d = parse(s);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
};

// Tambah n bulan; tanggal dibatasi ke akhir bulan (31 Jan + 1 bulan = 28/29 Feb).
export const addMonthsStr = (s, n) => {
  const d = parse(s);
  const r = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const lastDay = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
  r.setDate(Math.min(d.getDate(), lastDay));
  return toDateStr(r);
};

export const sortEvents = (list) =>
  [...list].sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));

// Daftar tanggal (YYYY-MM-DD) dari tanggal mulai s/d `untilStr`, maksimal MAX_REPEAT.
// weekly / biweekly: tiap 7 / 14 hari. monthly: hari & "minggu ke-N" yang sama tiap bulan
// (mis. Minggu pertama); bulan yang tidak punya minggu ke-N (mis. Minggu kelima) dilewati.
export function buildRecurrenceDates(startStr, untilStr, freq) {
  const start = parse(startStr);
  const until = parse(untilStr);
  const dates = [];
  if (freq === 'monthly') {
    const weekday = start.getDay();
    const nth = Math.ceil(start.getDate() / 7);
    for (let i = 0; dates.length < MAX_REPEAT; i++) {
      const first = new Date(start.getFullYear(), start.getMonth() + i, 1);
      if (first > until) break;
      const day = 1 + ((weekday - first.getDay() + 7) % 7) + (nth - 1) * 7;
      const cand = new Date(first.getFullYear(), first.getMonth(), day);
      if (cand.getMonth() !== first.getMonth()) continue;
      if (cand > until) break;
      dates.push(toDateStr(cand));
    }
    return dates;
  }
  const step = freq === 'biweekly' ? 14 : 7;
  for (const cur = new Date(start); cur <= until && dates.length < MAX_REPEAT; cur.setDate(cur.getDate() + step)) {
    dates.push(toDateStr(cur));
  }
  return dates;
}

export function describeRecurrence(freq, dateStr) {
  const d = parse(dateStr);
  const day = DAY_NAMES[d.getDay()];
  if (freq === 'weekly') return `Setiap hari ${day}`;
  if (freq === 'biweekly') return `Setiap 2 minggu (hari ${day})`;
  if (freq === 'monthly') return `Setiap ${day} ${NTH_LABELS[Math.ceil(d.getDate() / 7) - 1]} tiap bulan`;
  return '';
}

// Rentang Senin-Minggu dari pekan yang memuat tanggal tersebut.
export function getWeekRange(dateStr) {
  const start = addDaysStr(dateStr, -((parse(dateStr).getDay() + 6) % 7));
  return { start, end: addDaysStr(start, 6) };
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

// ["Senin", "30 Nov"] - kolom Hari/Tgl di warta (ringkas; tahun cukup di judul).
export function wartaDayLabel(dateStr) {
  const d = parse(dateStr);
  return [WARTA_DAY_NAMES[d.getDay()], `${d.getDate()} ${MONTH_SHORT[d.getMonth()]}`];
}

// "30 November – 6 Desember 2026" untuk judul agenda.
export function weekRangeLabel(start, end) {
  const a = parse(start);
  const b = parse(end);
  let left = `${a.getDate()}`;
  if (a.getFullYear() !== b.getFullYear()) left = `${a.getDate()} ${MONTH_NAMES[a.getMonth()]} ${a.getFullYear()}`;
  else if (a.getMonth() !== b.getMonth()) left = `${a.getDate()} ${MONTH_NAMES[a.getMonth()]}`;
  return `${left} – ${b.getDate()} ${MONTH_NAMES[b.getMonth()]} ${b.getFullYear()}`;
}

// Singkat nama ruangan supaya kolom Tempat tidak kepanjangan: "Ruang RPP Lantai 1" -> "R. RPP Lt. 1".
export const shortRoom = (room) => String(room || '').replace(/^Ruang\s+/i, 'R. ').replace(/\bLantai\s+/gi, 'Lt. ');

// Kelompokkan kegiatan dalam rentang tanggal per hari (urut tanggal & jam).
export function groupWeekEvents(events, start, end) {
  const groups = [];
  for (const ev of sortEvents(events.filter((e) => e.date >= start && e.date <= end))) {
    const last = groups[groups.length - 1];
    if (last && last.date === ev.date) last.events.push(ev);
    else groups.push({ date: ev.date, events: [ev] });
  }
  return groups;
}

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const speakerOf = (ev) => (ev.speaker && ev.speaker.trim()) || ev.department || '';

// Tabel "AGENDA SEPEKAN GKI CAMAR" (5 kolom, rata kiri) dengan style inline, supaya tampil
// sama di layar, saat dicetak, dan saat ditempel (paste) ke Word / Google Docs.
export function buildAgendaHtml(groups, range) {
  const B = '1px solid #000';
  const font = 'font-family:Arial,Helvetica,sans-serif;color:#000;';
  const cell = `${font}padding:3px 6px;text-align:left;vertical-align:top;font-size:10pt;line-height:1.3;`;
  const head = `${cell}border:${B};background:#d0d0d0;font-weight:bold;`;
  let html =
    '<table style="border-collapse:collapse;width:100%;-webkit-print-color-adjust:exact;print-color-adjust:exact;">' +
    `<tr><td colspan="5" style="${font}border:${B};background:#000;color:#fff;text-align:center;padding:5px 6px;">` +
    '<div style="font-size:15pt;font-weight:900;">AGENDA SEPEKAN GKI CAMAR</div>' +
    (range ? `<div style="font-size:10pt;font-weight:bold;">${esc(weekRangeLabel(range.start, range.end))}</div>` : '') +
    '</td></tr>' +
    `<tr><td style="${head}width:12%">Hari/Tgl</td><td style="${head}width:8%">Jam</td>` +
    `<td style="${head}width:35%">Kegiatan</td><td style="${head}width:21%">Tempat</td>` +
    `<td style="${head}width:24%">Pembicara/PJ</td></tr>`;
  for (const g of groups) {
    const [dayName, dayDate] = wartaDayLabel(g.date);
    g.events.forEach((ev, i) => {
      // Garis tipis abu-abu antar kegiatan di hari yang sama, garis hitam antar hari.
      const edge = `border-left:${B};border-right:${B};border-top:${i === 0 ? B : '1px solid #c8c8c8'};` +
        (i === g.events.length - 1 ? `border-bottom:${B};` : '');
      html += '<tr>';
      if (i === 0) {
        html += `<td rowspan="${g.events.length}" style="${cell}border:${B};"><b>${esc(dayName)}</b><br>${esc(dayDate)}</td>`;
      }
      html += `<td style="${cell}${edge}">${esc(ev.startTime)}</td><td style="${cell}${edge}">${esc(ev.title)}</td>` +
        `<td style="${cell}${edge}">${esc(shortRoom(ev.room))}</td><td style="${cell}${edge}">${esc(speakerOf(ev))}</td></tr>`;
    });
  }
  return `${html}</table>`;
}

export function buildAgendaText(groups, range) {
  const lines = [
    `AGENDA SEPEKAN GKI CAMAR${range ? ` (${weekRangeLabel(range.start, range.end)})` : ''}`,
    'Hari/Tgl\tJam\tKegiatan\tTempat\tPembicara/PJ',
  ];
  for (const g of groups) {
    const label = wartaDayLabel(g.date).join(', ');
    g.events.forEach((ev, i) => lines.push(`${i === 0 ? label : ''}\t${ev.startTime}\t${ev.title}\t${shortRoom(ev.room)}\t${speakerOf(ev)}`));
  }
  return lines.join('\n');
}
