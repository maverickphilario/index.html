import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Clock, X } from 'lucide-react';
import { BRISTOL_SCALE, COLOR_OPTIONS } from '../data/constants';
import type { BabRecord } from '../types/tracker';
import {
  analyzeAdditionalNote,
  combineDateAndTime,
  computeDefaultEndTime,
  formatClockWIB,
  formatDurationLabel,
  getCurrentLocalDateTime,
  getDateOnlyID,
  getDayNameID,
} from '../utils/digestiveLogic';
import { BristolArtwork } from './BristolArtwork';

interface RecordFormModalProps {
  open: boolean;
  editingRecord: BabRecord | null;
  onClose: () => void;
  onSave: (payload: Omit<BabRecord, 'id' | 'createdAt'>, editingId: string | null) => void;
}

const NOTE_TONE_CLASSES: Record<string, string> = {
  positive: 'text-sage-700',
  warning: 'text-amber-800',
  alert: 'text-rose-700',
  info: 'text-sky-800',
  neutral: 'text-cocoa-700',
};

export const RecordFormModal: React.FC<RecordFormModalProps> = ({
  open,
  editingRecord,
  onClose,
  onSave,
}) => {
  const [dateOnly, setDateOnly] = useState('');
  const [timeStart, setTimeStart] = useState('08:00');
  const [timeEnd, setTimeEnd] = useState('08:10');
  const [bristolType, setBristolType] = useState<number>(4);
  const [color, setColor] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [validationError, setValidationError] = useState<string>('');

  useEffect(() => {
    if (!open) return;
    setValidationError('');
    if (editingRecord) {
      const safeDt =
        editingRecord.dateTime && editingRecord.dateTime.includes('T')
          ? editingRecord.dateTime
          : getCurrentLocalDateTime();
      const [dPart, tPart] = safeDt.split('T');
      const start = (editingRecord.timeStart || tPart || '08:00').slice(0, 5);
      const end = (editingRecord.timeEnd || computeDefaultEndTime(start, 10)).slice(0, 5);
      setDateOnly(dPart);
      setTimeStart(start);
      setTimeEnd(end);
      setBristolType(Number(editingRecord.type) || 4);
      setColor(editingRecord.color || '');
      setNote(editingRecord.note || '');
    } else {
      const nowLocal = getCurrentLocalDateTime();
      const [dPart, tPart] = nowLocal.split('T');
      const start = tPart.slice(0, 5);
      setDateOnly(dPart);
      setTimeStart(start);
      setTimeEnd(computeDefaultEndTime(start, 8));
      setBristolType(4);
      setColor('Cokelat Normal');
      setNote('');
    }
  }, [open, editingRecord]);

  const combinedDateTime = useMemo(
    () => combineDateAndTime(dateOnly, timeStart),
    [dateOnly, timeStart]
  );
  const dayName = useMemo(() => getDayNameID(combinedDateTime), [combinedDateTime]);
  const dateText = useMemo(() => getDateOnlyID(combinedDateTime), [combinedDateTime]);
  const durationText = useMemo(() => formatDurationLabel(timeStart, timeEnd), [timeStart, timeEnd]);
  const noteInsight = useMemo(() => analyzeAdditionalNote(note, bristolType), [note, bristolType]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dateOnly.trim() || !timeStart.trim() || !timeEnd.trim()) {
      setValidationError('Tanggal, jam mulai, dan jam selesai wajib diisi.');
      return;
    }
    onSave(
      {
        dateTime: combineDateAndTime(dateOnly, timeStart),
        timeStart: timeStart.slice(0, 5),
        timeEnd: timeEnd.slice(0, 5),
        type: bristolType,
        color,
        note: note.trim(),
        updatedAt: new Date().toISOString(),
      },
      editingRecord ? editingRecord.id : null
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-cocoa-900/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="record-form-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-3xl bg-[#FFFDF9] border border-cream-300 shadow-2xl max-h-[92vh] flex flex-col animate-panel-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-cream-200 flex items-center justify-between shrink-0">
          <div>
            <h2 id="record-form-title" className="text-lg font-extrabold text-cocoa-900">
              {editingRecord ? 'Edit Catatan BAB' : 'Tambah Catatan BAB'}
            </h2>
            <p className="text-xs text-cocoa-500">
              {dayName}, {dateText} · {formatClockWIB(timeStart)} – {formatClockWIB(timeEnd)}
              {durationText ? ` (${durationText})` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form catatan"
            className="w-9 h-9 rounded-xl text-cocoa-500 hover:bg-cream-100 hover:text-cocoa-800 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
          {validationError && (
            <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
              {validationError}
            </p>
          )}

          {/* Date & time slots */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="time-slot-field rounded-2xl p-3 flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-cocoa-600 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-cocoa-500" />
                Tanggal
              </span>
              <input
                type="date"
                value={dateOnly}
                onChange={(e) => setDateOnly(e.target.value)}
                required
                className="w-full bg-transparent text-sm font-bold font-mono tabular-nums text-cocoa-900 outline-none cursor-pointer"
              />
            </label>

            <label className="time-slot-field rounded-2xl p-3 flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-cocoa-600 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-sage-600" />
                Dari Jam
              </span>
              <input
                type="time"
                value={timeStart}
                onChange={(e) => {
                  setTimeStart(e.target.value);
                  if (!timeEnd) setTimeEnd(computeDefaultEndTime(e.target.value, 8));
                }}
                required
                className="w-full bg-transparent text-sm font-bold font-mono tabular-nums text-cocoa-900 outline-none cursor-pointer"
              />
            </label>

            <label className="time-slot-field rounded-2xl p-3 flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-cocoa-600 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-cocoa-600" />
                Sampai Jam
              </span>
              <input
                type="time"
                value={timeEnd}
                onChange={(e) => setTimeEnd(e.target.value)}
                required
                className="w-full bg-transparent text-sm font-bold font-mono tabular-nums text-cocoa-900 outline-none cursor-pointer"
              />
            </label>
          </div>

          {/* Bristol 1-7 picker */}
          <div className="space-y-2.5">
            <p className="text-sm font-bold text-cocoa-900">Bentuk & Tekstur (Skala Bristol 1–7)</p>
            <div className="grid grid-cols-1 gap-2">
              {BRISTOL_SCALE.map((item) => {
                const selected = bristolType === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setBristolType(item.value)}
                    className={`w-full text-left flex items-center gap-3 p-2.5 sm:p-3 rounded-2xl border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-cream-100 border-cocoa-600 ring-1 ring-cocoa-500/40'
                        : 'bg-cream-50/70 border-cream-200 hover:border-cocoa-300'
                    }`}
                  >
                    <div className="w-16 h-11 shrink-0 rounded-xl bg-white border border-cream-200 p-1 flex items-center justify-center">
                      <BristolArtwork type={item.value} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5">
                        <span className="text-sm font-bold text-cocoa-900">{item.title}</span>
                        <span aria-hidden="true" className="text-cocoa-300">
                          ·
                        </span>
                        <span className={`text-xs font-semibold ${item.textColorClass}`}>
                          {item.category}
                        </span>
                      </div>
                      <p className="text-xs text-cocoa-600 mt-0.5">{item.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Color selector */}
          <div className="space-y-1.5">
            <label htmlFor="bab-color-select" className="block text-sm font-bold text-cocoa-900">
              Warna <span className="text-xs font-normal text-cocoa-500">(opsional)</span>
            </label>
            <select
              id="bab-color-select"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl border border-cream-300 bg-cream-50 focus:bg-white focus:border-cocoa-500 text-sm text-cocoa-900 outline-none cursor-pointer"
            >
              <option value="">Tidak dicatat</option>
              {COLOR_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Additional note + LIVE analysis insight */}
          <div className="space-y-2">
            <label htmlFor="bab-note-input" className="block text-sm font-bold text-cocoa-900">
              Catatan Tambahan <span className="text-xs font-normal text-cocoa-500">(opsional)</span>
            </label>
            <textarea
              id="bab-note-input"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: terasa lancar setelah minum air hangat pagi hari..."
              className="w-full px-3.5 py-2.5 rounded-2xl border border-cream-300 bg-cream-50 focus:bg-white focus:border-cocoa-500 text-sm text-cocoa-900 outline-none resize-none"
            />
            {noteInsight.hasNote && (
              <div
                data-testid="live-note-insight"
                className="rounded-2xl bg-sage-50 border border-sage-200 px-3.5 py-2.5 space-y-1"
              >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                  <span className="font-bold text-cocoa-700">Analisis Catatan:</span>
                  {noteInsight.tags.map((t, i) => (
                    <React.Fragment key={t.label}>
                      {i > 0 && (
                        <span aria-hidden="true" className="text-cocoa-300">
                          ·
                        </span>
                      )}
                      <span className={`font-semibold ${NOTE_TONE_CLASSES[t.tone] || 'text-cocoa-700'}`}>
                        {t.label}
                      </span>
                    </React.Fragment>
                  ))}
                </div>
                <p className="text-xs text-cocoa-600 leading-relaxed">{noteInsight.tip}</p>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-cream-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-cocoa-700 hover:bg-cream-100 transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-cocoa-600 hover:bg-cocoa-700 transition-colors cursor-pointer"
            >
              {editingRecord ? 'Perbarui Catatan' : 'Simpan Catatan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
