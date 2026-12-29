import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { BRISTOL_SCALE } from '../data/constants';
import type { BabRecord, HistoryFilter } from '../types/tracker';
import {
  analyzeAdditionalNote,
  filterRecords,
  getDateOnlyID,
  getDayNameID,
  getTimeRangeID,
} from '../utils/digestiveLogic';
import { BristolArtwork } from './BristolArtwork';

interface HistoryViewProps {
  records: BabRecord[];
  referenceDate: Date;
  onAdd: () => void;
  onEdit: (record: BabRecord) => void;
  onDelete: (record: BabRecord) => void;
}

const NOTE_TONE_CLASSES: Record<string, string> = {
  positive: 'text-sage-700',
  warning: 'text-amber-800',
  alert: 'text-rose-700',
  info: 'text-sky-800',
  neutral: 'text-cocoa-700',
};

const CATEGORIES = ['all', 'Ideal', 'Normal', 'Sembelit', 'Agak Lunak', 'Diare'] as const;

export const HistoryView: React.FC<HistoryViewProps> = ({
  records,
  referenceDate,
  onAdd,
  onEdit,
  onDelete,
}) => {
  const [period, setPeriod] = useState<HistoryFilter>('all');
  const [category, setCategory] = useState<string>('all');
  const [query, setQuery] = useState<string>('');

  const filtered = useMemo(
    () => filterRecords(records, period, query, category, referenceDate),
    [records, period, query, category, referenceDate]
  );

  return (
    <section aria-label="Riwayat catatan BAB" className="space-y-5 animate-panel-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-cocoa-900">Riwayat Catatan</h1>
          <p className="text-sm text-cocoa-600 mt-1">
            {filtered.length} catatan ditampilkan.
          </p>
        </div>

        <button
          type="button"
          onClick={onAdd}
          className="px-4 py-2.5 rounded-xl bg-cocoa-600 hover:bg-cocoa-700 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Tambah Catatan
        </button>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="surface-card rounded-2xl p-3.5 sm:p-4 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-cocoa-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari catatan, warna, hari, atau kata kunci..."
            aria-label="Cari riwayat catatan"
            className="w-full pl-10 pr-4 py-2 rounded-xl bg-cream-50 border border-cream-200 focus:bg-white focus:border-cocoa-500 text-sm text-cocoa-900 outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl p-1 bg-cream-100 border border-cream-200" role="group" aria-label="Filter periode">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'month', label: 'Bulan Ini' },
                { id: 'year', label: 'Tahun Ini' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={period === f.id}
                onClick={() => setPeriod(f.id)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  period === f.id ? 'bg-cocoa-600 text-white' : 'text-cocoa-700 hover:bg-cream-200/70'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter kategori Bristol"
            className="px-3 py-2 rounded-xl bg-cream-50 border border-cream-200 text-xs font-semibold text-cocoa-800 outline-none cursor-pointer"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'all' ? 'Semua Kategori' : cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Records List */}
      {filtered.length === 0 ? (
        <div className="surface-card rounded-3xl border-dashed border-cream-300 p-10 text-center space-y-2">
          <h2 className="text-base font-extrabold text-cocoa-900">
            {records.length === 0 ? 'Belum ada catatan' : 'Belum ada catatan yang cocok'}
          </h2>
          {records.length > 0 && (
            <p className="text-sm text-cocoa-600 max-w-sm mx-auto">
              Coba ubah filter periode, kategori, atau kata kunci pencarian.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-3" data-testid="records-list">
          {filtered.map((item) => {
            const info = BRISTOL_SCALE.find((b) => b.value === Number(item.type)) || BRISTOL_SCALE[3];
            const analysis = analyzeAdditionalNote(item.note, item.type);
            return (
              <article
                key={item.id}
                className="surface-card surface-card-interactive rounded-2xl p-4 sm:p-5 flex items-start gap-4"
              >
                <div className="w-16 h-12 rounded-xl bg-cream-50 border border-cream-200 p-1 flex items-center justify-center shrink-0">
                  <BristolArtwork type={info.value} />
                </div>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-cocoa-500">
                        <span className="font-bold text-cocoa-800">{getDayNameID(item.dateTime)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{getDateOnlyID(item.dateTime)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-sage-700 font-semibold">
                          {getTimeRangeID(item)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1">
                        <h3 className="text-base font-extrabold text-cocoa-900">{info.title}</h3>
                        <span aria-hidden="true" className="text-cocoa-300">
                          ·
                        </span>
                        <span className={`text-xs font-bold ${info.textColorClass}`}>{info.category}</span>
                        {item.color && (
                          <>
                            <span aria-hidden="true" className="text-cocoa-300">
                              ·
                            </span>
                            <span className="text-xs text-cocoa-600">{item.color}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onEdit(item)}
                        aria-label={`Edit catatan ${getDateOnlyID(item.dateTime)}`}
                        className="w-9 h-9 rounded-xl text-cocoa-600 hover:bg-cream-100 hover:text-cocoa-900 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(item)}
                        aria-label={`Hapus catatan ${getDateOnlyID(item.dateTime)}`}
                        className="w-9 h-9 rounded-xl text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {item.note && (
                    <div className="pt-2 border-t border-cream-200/80 space-y-1">
                      <p className="text-sm text-cocoa-800 leading-relaxed">{item.note}</p>
                      {analysis.hasNote && (
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                          {analysis.tags.map((t, idx) => (
                            <React.Fragment key={t.label}>
                              {idx > 0 && (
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
                      )}
                      {analysis.tip && (
                        <p className="text-xs text-cocoa-600 leading-relaxed">{analysis.tip}</p>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
