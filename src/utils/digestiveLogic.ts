import { BRISTOL_SCALE, DAY_NAMES_ID, DAY_SHORT_ID, MONTH_NAMES } from '../data/constants';
import type {
  BabRecord,
  CheckinAnalysisResult,
  DiscomfortType,
  ExerciseLevel,
  HeatmapDay,
  HistoryFilter,
  NoteAnalysis,
  NoteTag,
  ReminderState,
  SmartFeedback,
  TrackerStats,
} from '../types/tracker';

function parseDateSafe(input: string): Date | null {
  if (!input) return null;
  const parsed = new Date(input);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

export function getDayNameID(dateTimeStr: string): string {
  const d = parseDateSafe(dateTimeStr);
  if (!d) return '-';
  return DAY_NAMES_ID[d.getDay()] ?? '-';
}

export function getDateOnlyID(dateTimeStr: string): string {
  const d = parseDateSafe(dateTimeStr);
  if (!d) return '-';
  return `${d.getDate()} ${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatClockWIB(timeStr: string): string {
  if (!timeStr) return '-';
  return `${timeStr.slice(0, 5).replace(/\./g, ':')} WIB`;
}

export function formatDateTimeID(dateTimeStr: string): string {
  const d = parseDateSafe(dateTimeStr);
  if (!d) return '-';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${getDayNameID(dateTimeStr)}, ${getDateOnlyID(dateTimeStr)} · ${hh}:${mm} WIB`;
}

export function formatDurationLabel(startStr: string, endStr: string): string {
  if (!startStr || !endStr) return '';
  const [sH, sM] = startStr.slice(0, 5).split(':').map(Number);
  const [eH, eM] = endStr.slice(0, 5).split(':').map(Number);
  if ([sH, sM, eH, eM].some((n) => Number.isNaN(n))) return '';
  let diffMins = eH * 60 + eM - (sH * 60 + sM);
  if (diffMins < 0) diffMins += 24 * 60;
  if (diffMins === 0) return '< 1 menit';
  if (diffMins < 60) return `${diffMins} menit`;
  const hrs = Math.floor(diffMins / 60);
  const mins = diffMins % 60;
  return mins > 0 ? `${hrs} jam ${mins} mnt` : `${hrs} jam`;
}

export function getTimeRangeID(item: Pick<BabRecord, 'dateTime' | 'timeStart' | 'timeEnd'>): string {
  const fallbackStart =
    item.dateTime && item.dateTime.includes('T') ? item.dateTime.split('T')[1].slice(0, 5) : '08:00';
  const start = (item.timeStart || fallbackStart).slice(0, 5);
  const end = (item.timeEnd || start).slice(0, 5);
  const dur = formatDurationLabel(start, end);
  const rangeStr = `${formatClockWIB(start)} – ${formatClockWIB(end)}`;
  return dur ? `${rangeStr} (${dur})` : rangeStr;
}

export function getCurrentLocalDateTime(now: Date = new Date()): string {
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 16);
}

export function combineDateAndTime(dateStr: string, timeStr: string, now: Date = new Date()): string {
  const localNow = getCurrentLocalDateTime(now);
  const cleanDate = dateStr && dateStr.trim() ? dateStr.trim() : localNow.slice(0, 10);
  const cleanTime = timeStr && timeStr.trim() ? timeStr.trim().slice(0, 5) : localNow.slice(11, 16);
  return `${cleanDate}T${cleanTime}`;
}

export function computeDefaultEndTime(startClock: string, durationMinutes = 10): string {
  const [h, m] = startClock.slice(0, 5).split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return startClock.slice(0, 5);
  const total = (h * 60 + m + durationMinutes) % (24 * 60);
  const eh = String(Math.floor(total / 60)).padStart(2, '0');
  const em = String(total % 60).padStart(2, '0');
  return `${eh}:${em}`;
}

export function formatLitersID(val: number): string {
  return `${Number(val)
    .toFixed(2)
    .replace(/\.00$/, '')
    .replace(/(\.\d)0$/, '$1')
    .replace('.', ',')} L`;
}

export function analyzeAdditionalNote(noteText: string, bristolType: number | null = null): NoteAnalysis {
  const raw = (noteText || '').trim();
  if (!raw) {
    return { hasNote: false, tags: [], tip: '' };
  }

  const lower = raw.toLowerCase();
  const tags: NoteTag[] = [];
  const tips: string[] = [];

  if (/(sakit|nyeri|perih|ngilu|kram|melilit|menusuk)/.test(lower)) {
    tags.push({ label: 'Ada rasa nyeri', tone: 'alert' });
    tips.push(
      'Perhatikan pola nyeri dan jangan memaksakan mengejan; jika keluhan makin kuat atau berulang, konsultasikan ke orang tua/wali atau dokter.'
    );
  }
  if (/(mengejan|keras|susah keluar|tertahan|ngedan)/.test(lower)) {
    tags.push({ label: 'Mengejan / keras', tone: 'warning' });
    tips.push(
      'Posisikan kaki sedikit lebih tinggi (pijakan kecil) saat duduk di toilet, serta cukupi air putih dan serat harian.'
    );
  }
  if (/(darah|berdarah|merah segar|feses hitam|hitam pekat)/.test(lower)) {
    tags.push({ label: 'Sinyal warna perlu dicek', tone: 'alert' });
    tips.push(
      'Catatan menyebutkan darah atau warna gelap pekat—sebaiknya segera periksakan atau beri tahu orang tua/wali atau tenaga medis.'
    );
  }
  if (
    /(pedas|sambal|cabe|cabai|seblak|mendoan|gorengan|minyak|lemak|santan|bpk|saksang|kidu|padang|indomie|mie|kopi|susu|keju|junk food)/.test(
      lower
    )
  ) {
    tags.push({ label: 'Terkait pola makan', tone: 'warning' });
    tips.push(
      'Pemicu dari makanan/minuman tertentu bisa memengaruhi tekstur & kelancaran BAB; amati polanya agar tahu menu yang paling nyaman.'
    );
  }
  if (/(air hangat|air putih|minum air|serat|sayur|buah|pepaya|pisang|yogurt|probiotik)/.test(lower)) {
    tags.push({ label: 'Kebiasaan positif', tone: 'positive' });
    tips.push('Asupan cairan, serat, atau probiotik yang kamu catat sangat mendukung ritme pencernaan sehat.');
  }
  if (/(lancar|lega|plong|nyaman|mudah|cepat)/.test(lower)) {
    tags.push({ label: 'Lancar & lega', tone: 'positive' });
    tips.push('Respons pencernaan terasa lega—pola makan dan hidrasi sebelum waktu ini cocok untuk dipertahankan.');
  }
  if (/(tahan|menahan|nahan|buru-buru|keburu|stres|begadang|kurang tidur)/.test(lower)) {
    tags.push({ label: 'Ritme tertahan', tone: 'info' });
    tips.push(
      'Menahan BAB, kurang tidur, atau stres sering mengganggu ritme usus; luangkan waktu tenang saat tubuh memberi sinyal.'
    );
  }

  const typeNum = bristolType === null ? NaN : Number(bristolType);
  if (!Number.isNaN(typeNum) && typeNum <= 2 && tags.length === 0) {
    tags.push({ label: 'Pada feses keras', tone: 'warning' });
    tips.push('Catatan ini muncul saat tipe feses cenderung keras—tambah asupan cairan dan serat di hari berikutnya.');
  } else if (!Number.isNaN(typeNum) && typeNum >= 6 && tags.length === 0) {
    tags.push({ label: 'Pada feses lembek/cair', tone: 'alert' });
    tips.push('Catatan ini muncul saat feses lembek/cair—jaga hidrasi dan kurangi dulu makanan pemicu iritasi.');
  }

  if (tags.length === 0) {
    tags.push({ label: 'Observasi pribadi', tone: 'neutral' });
    tips.push('Catatan tersimpan sebagai konteks pribadi untuk membandingkan kondisi antar hari.');
  }

  return {
    hasNote: true,
    tags: tags.slice(0, 3),
    tip: tips[0] || '',
  };
}

export function generateSmartCheckinAnalysis(
  foods: string[],
  waterLiters: number,
  exercise: ExerciseLevel,
  discomfort: DiscomfortType,
  records: BabRecord[],
  nowMs: number = Date.now()
): CheckinAnalysisResult {
  let score = 70;
  const actions: string[] = [];

  const hasFiber =
    foods.includes('Salad') || foods.includes('Buah & sayur') || foods.includes('Nasi merah');
  const heavySet = [
    'Ayam goreng',
    'Junk food',
    'Nasi padang',
    'Babi panggang karo',
    'Kidu-kidu',
    'Saksang',
    'Kwetiau goreng',
    'Nasi goreng',
  ];
  const hasHeavyFat = foods.some((f) => heavySet.includes(f));
  const hasInstantOrSpicy = foods.includes('Indomie');

  if (foods.includes('Salad') || foods.includes('Buah & sayur')) score += 8;
  if (foods.includes('Nasi merah')) score += 6;
  if (hasHeavyFat) score -= 5;
  if (hasInstantOrSpicy) score -= 6;

  if (waterLiters >= 2) score += 12;
  else if (waterLiters >= 1.25) score += 4;
  else score -= 12;

  if (exercise === 'Ya') score += 10;
  else if (exercise === 'Sedikit') score += 3;
  else score -= 6;

  if (discomfort === 'Tidak ada') score += 5;
  else score -= 12;

  score = Math.max(15, Math.min(100, score));

  let lastPoopContext = 'Kamu belum memiliki catatan BAB sebelumnya.';
  if (records.length > 0) {
    const sorted = [...records].sort(
      (a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime()
    );
    const last = sorted[0];
    const diffMs = Math.max(0, nowMs - new Date(last.dateTime).getTime());
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const diffHours = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60)));
    const timeText =
      diffDays >= 1 ? `${diffDays} hari lalu` : diffHours >= 1 ? `${diffHours} jam lalu` : 'baru saja';
    lastPoopContext = `Catatan terakhir: Tipe ${last.type} (${timeText}).`;
  }

  const foodText = foods.length > 0 ? foods.join(', ') : 'makanan belum dipilih';
  const waterLabel = formatLitersID(waterLiters);
  const summary = `${lastPoopContext} Hari ini kamu minum ${waterLabel} air, menu: ${foodText}, aktivitas: ${exercise}, keluhan: ${discomfort}.`;

  if (waterLiters < 2) {
    const kurangLiter = Math.max(0.25, Number((2 - waterLiters).toFixed(2)));
    actions.push(`Tambah minum sekitar ${formatLitersID(kurangLiter)} air putih lagi agar mencapai target minimal 2 L hari ini.`);
  } else {
    actions.push(`Bagus! Asupan airmu (${waterLabel}) sudah mencapai target hidrasi harian.`);
  }

  if (!hasFiber) {
    actions.push('Tambahkan salad, buah/sayur segar, atau nasi merah agar asupan serat pencernaan lebih seimbang.');
  } else if (hasHeavyFat || hasInstantOrSpicy) {
    actions.push(
      'Menu hari ini mencakup makanan kaya bumbu atau lemak—imbangi dengan sayur/buah dan minum air yang cukup.'
    );
  } else {
    actions.push('Kombinasi makananmu hari ini sangat mendukung pencernaan yang teratur, pertahankan.');
  }

  if (exercise === 'Belum') {
    actions.push('Coba jalan santai atau peregangan ringan 10–15 menit untuk membantu pergerakan usus.');
  } else if (discomfort !== 'Tidak ada') {
    actions.push(
      `Karena ada keluhan "${discomfort}", istirahat cukup dan minum air hangat. Jika berlanjut, beri tahu orang tua/wali atau dokter.`
    );
  } else {
    actions.push('Luangkan waktu ke toilet dengan santai saat tubuh memberi sinyal dan hindari menahannya.');
  }

  let label = 'Perlu Perhatian';
  if (score >= 85) label = 'Sangat Baik!';
  else if (score >= 65) label = 'Cukup Baik';
  else if (score >= 45) label = 'Perlu Ditingkatkan';

  return { score, label, summary, actions: actions.slice(0, 3) };
}

export function computeStats(records: BabRecord[], now: Date = new Date()): TrackerStats {
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const startOfToday = new Date(currentYear, currentMonth, now.getDate());
  const startOfWeek = new Date(startOfToday);
  startOfWeek.setDate(startOfToday.getDate() - 6);

  let countToday = 0;
  let countWeek = 0;
  let countMonth = 0;
  let countYear = 0;
  let bristolSum = 0;
  let bristolSampleCount = 0;

  const monthlyCounts = new Array<number>(12).fill(0);
  const bristolCounts = new Array<number>(7).fill(0);
  const monthTypeMap: Record<number, number> = {};

  for (const r of records) {
    const d = parseDateSafe(r.dateTime);
    if (!d) continue;
    if (d >= startOfToday) countToday++;
    if (d >= startOfWeek) countWeek++;
    if (d.getFullYear() === currentYear) {
      countYear++;
      monthlyCounts[d.getMonth()]++;
      const t = Number(r.type);
      if (t >= 1 && t <= 7) {
        bristolCounts[t - 1]++;
        bristolSum += t;
        bristolSampleCount++;
      }
      if (d.getMonth() === currentMonth) {
        countMonth++;
        if (t >= 1 && t <= 7) {
          monthTypeMap[t] = (monthTypeMap[t] || 0) + 1;
        }
      }
    }
  }

  const weeksElapsed = Math.max(1, now.getDate() / 7);
  const avgMonthPerWeek = (countMonth / weeksElapsed).toFixed(1).replace('.', ',');
  const monthsElapsed = Math.max(1, currentMonth + 1);
  const avgYearPerMonth = (countYear / monthsElapsed).toFixed(1).replace('.', ',');

  let topTypeText = 'Belum ada data';
  let topTypeValue: number | null = null;
  let topCount = 0;

  Object.entries(monthTypeMap).forEach(([typeKey, c]) => {
    if (c > topCount) {
      topCount = c;
      topTypeValue = Number(typeKey);
      topTypeText = `Tipe ${typeKey} (${c}×)`;
    }
  });

  return {
    countToday,
    countWeek,
    countMonth,
    countYear,
    avgMonthPerWeek,
    avgYearPerMonth,
    topTypeText,
    topTypeValue,
    monthlyCounts,
    bristolCounts,
    avgBristolScore: bristolSampleCount > 0 ? bristolSum / bristolSampleCount : null,
  };
}

export function computeReminderState(
  records: BabRecord[],
  displayName: string,
  nowMs: number = Date.now()
): ReminderState {
  const name = displayName.trim() || 'Sahabat';

  if (records.length === 0) {
    return {
      status: 'empty',
      badge: 'Pengingat Pencernaan',
      title: `${name}, belum ada catatan BAB hari ini`,
      desc: 'Mulai catat saat kamu BAB agar pola hidrasi, serat, dan ritme mingguan bisa dipantau otomatis.',
      daysSinceLast: null,
    };
  }

  const sorted = [...records].sort(
    (a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime()
  );
  const last = sorted[0];
  const lastDate = parseDateSafe(last.dateTime);
  if (!lastDate) {
    return {
      status: 'empty',
      badge: 'Pengingat Pencernaan',
      title: `Halo ${name}, perbarui catatan terbaru`,
      desc: 'Tambahkan catatan BAB baru untuk memantau ritme pencernaanmu.',
      daysSinceLast: null,
    };
  }

  const diffMs = Math.max(0, nowMs - lastDate.getTime());
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const diffHours = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60)));

  if (diffDays >= 3) {
    return {
      status: 'overdue',
      badge: `Sudah ${diffDays} hari belum tercatat`,
      title: `Sudah ${diffDays} hari belum BAB, ${name}`,
      desc: 'Perbanyak minum air putih, konsumsi buah/sayur berserat, dan lakukan jalan ringan. Jika terasa tidak nyaman atau berlanjut, segera diskusikan dengan orang tua/wali atau dokter.',
      daysSinceLast: diffDays,
    };
  }

  const timeAgoText =
    diffDays >= 1 ? `${diffDays} hari lalu` : diffHours >= 1 ? `${diffHours} jam lalu` : 'baru saja';

  return {
    status: 'healthy',
    badge: 'Ritme terpantau',
    title: `Kerja bagus, ${name} — pencernaan teratur`,
    desc: `Catatan terakhir: ${timeAgoText} (Tipe ${last.type}). Pertahankan asupan air dan pola makan seimbang.`,
    daysSinceLast: diffDays,
  };
}

export function computeSmartFeedback(
  records: BabRecord[],
  countMonth: number,
  countWeek: number,
  now: Date = new Date()
): SmartFeedback {
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  const monthRecords = records.filter((r) => {
    const d = parseDateSafe(r.dateTime);
    return d !== null && d.getFullYear() === currentYear && d.getMonth() === currentMonth;
  });

  const sample = monthRecords.length > 0 ? monthRecords : records;

  if (sample.length === 0) {
    return {
      text: 'Belum ada cukup data untuk dianalisis. Tambahkan beberapa catatan BAB agar Feedback Pintar dapat membaca pola pencernaanmu.',
      note: '',
      tone: 'neutral',
    };
  }

  const sumType = sample.reduce((acc, r) => acc + Number(r.type || 4), 0);
  const avgType = sumType / sample.length;
  const avgFormatted = avgType.toFixed(1).replace('.', ',');

  const hardCount = sample.filter((r) => Number(r.type) <= 2).length;
  const softCount = sample.filter((r) => Number(r.type) >= 5).length;

  let text = '';
  let note = '';
  let tone: SmartFeedback['tone'] = 'ideal';

  if (avgType <= 2.4) {
    tone = 'warning';
    text = `Rata-rata bentuk feses berada di Tipe ${avgFormatted} (cenderung keras) dengan frekuensi ${countWeek}× minggu ini dan ${countMonth}× bulan ini. Tingkatkan air putih (≥ 2 L/hari), buah/sayur berserat, dan aktivitas ringan.`;
  } else if (avgType <= 4.4) {
    tone = 'ideal';
    text = `Mantap! Rata-rata bentuk fesesmu berada di Tipe ${avgFormatted} (Normal–Ideal) dengan frekuensi ${countWeek}× minggu ini dan ${countMonth}× bulan ini. Pertahankan hidrasi dan jadwal makan teraturnya.`;
  } else {
    tone = 'alert';
    text = `Rata-rata bentuk feses berada di Tipe ${avgFormatted} (cenderung lembek/cair) dengan frekuensi ${countWeek}× minggu ini dan ${countMonth}× bulan ini. Jaga hidrasi (air/elektrolit), kurangi makanan pedas atau berminyak, dan istirahat cukup.`;
  }

  if (hardCount >= 4) {
    note =
      'Catatan ramah: Kamu mencatat feses keras (Tipe 1–2) beberapa kali. Jika berlanjut lama atau disertai nyeri, diskusikan dengan orang tua/wali atau tenaga kesehatan.';
  } else if (softCount >= 4) {
    note =
      'Catatan ramah: Kamu mencatat feses lembek/cair (Tipe 5–7) beberapa kali. Jika terus berulang, pertimbangkan konsultasi ke tenaga kesehatan.';
  }

  const notesWithText = sample.filter((r) => r.note && r.note.trim().length > 0);
  if (notesWithText.length > 0) {
    const combinedNotes = notesWithText.map((r) => r.note.toLowerCase()).join(' ');
    if (/(sakit|nyeri|perih|darah|berdarah|mengejan)/.test(combinedNotes)) {
      text +=
        ' Dari catatan tambahan terdeteksi sinyal nyeri atau mengejan—pantau kondisimu dengan lebih teliti.';
      if (!note) {
        note =
          'Perhatian dari catatan tambahan: Ada penyebutan rasa tidak nyaman atau mengejan. Bila berlanjut, segera periksakan diri.';
      }
    } else if (/(pedas|sambal|gorengan|minyak|kopi|junk food|indomie)/.test(combinedNotes)) {
      text +=
        ' Catatan juga menyebut beberapa makanan pemicu—bandingkan dengan tipe Bristol agar tahu batas nyaman tubuhmu.';
    } else if (/(lancar|lega|plong|air hangat|serat)/.test(combinedNotes)) {
      text += ' Catatan tambahanmu banyak menyoroti rasa lega dan kebiasaan positif yang mendukung pencernaan.';
    }
  }

  return { text, note, tone };
}

export function filterRecords(
  records: BabRecord[],
  period: HistoryFilter,
  query: string,
  category: string,
  now: Date = new Date()
): BabRecord[] {
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const normalizedQuery = query.trim().toLowerCase();

  return [...records]
    .sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime())
    .filter((item) => {
      const d = parseDateSafe(item.dateTime);
      if (!d) return false;
      if (period === 'month' && !(d.getFullYear() === currentYear && d.getMonth() === currentMonth)) {
        return false;
      }
      if (period === 'year' && d.getFullYear() !== currentYear) {
        return false;
      }

      const info = BRISTOL_SCALE.find((b) => b.value === Number(item.type));
      if (category && category !== 'all' && info?.category !== category) {
        return false;
      }

      if (normalizedQuery) {
        const haystack = [
          info?.title || '',
          info?.category || '',
          item.color || '',
          item.note || '',
          getDayNameID(item.dateTime),
          getDateOnlyID(item.dateTime),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }

      return true;
    });
}

export function buildHeatmapDays(
  records: BabRecord[],
  days: number = 28,
  now: Date = new Date()
): HeatmapDay[] {
  const byDay = new Map<string, { count: number; typeSum: number }>();

  for (const r of records) {
    const d = parseDateSafe(r.dateTime);
    if (!d) continue;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const existing = byDay.get(key) || { count: 0, typeSum: 0 };
    existing.count += 1;
    existing.typeSum += Number(r.type || 4);
    byDay.set(key, existing);
  }

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const result: HeatmapDay[] = [];

  for (let i = days - 1; i >= 0; i--) {
    const cur = new Date(today);
    cur.setDate(today.getDate() - i);
    const key = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`;
    const bucket = byDay.get(key);
    result.push({
      dateKey: key,
      dayLabel: DAY_SHORT_ID[cur.getDay()],
      dayNumber: cur.getDate(),
      count: bucket ? bucket.count : 0,
      avgType: bucket ? bucket.typeSum / bucket.count : null,
      isToday: i === 0,
    });
  }

  return result;
}

export function getLocalDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function msUntilNextLocalMidnight(now: Date = new Date()): number {
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1, 0);
  return Math.max(1000, nextMidnight.getTime() - now.getTime());
}

