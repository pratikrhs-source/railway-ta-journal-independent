import React from 'react';
import {AlertTriangle, Pencil, Plus, TrainFront, Trash2} from 'lucide-react';
import {
  CalculatedJourneyRow,
  JournalSummary,
  PAGE1_MAX_JOURNEYS,
  PAGE2_MAX_JOURNEYS,
  TOTAL_MAX_JOURNEYS,
} from '../types/journal';
import {OFFICIAL_FORM_TEXT} from '../utils/officialFormText';
import {formatDateIndian, formatIndianCurrency} from '../utils/taCalculator';

interface JourneyTableSectionProps {
  summary: JournalSummary;
  onAddJourney: () => void;
  onEditJourney: (entry: CalculatedJourneyRow) => void;
  onDeleteJourney: (id: string) => void;
  onClearAllJourneys: () => void;
}

export const JourneyTableSection: React.FC<JourneyTableSectionProps> = ({
  summary,
  onAddJourney,
  onEditJourney,
  onDeleteJourney,
  onClearAllJourneys,
}) => {
  const c = OFFICIAL_FORM_TEXT.columns;
  const totalCount = summary.rows.length;

  return (
    <section
      id="journey-details"
      aria-labelledby="journey-details-heading"
      className="rounded-2xl border border-slate-200/90 bg-white shadow-sm overflow-hidden"
    >
      {/* Section Header & Controls */}
      <div className="flex flex-col gap-3 border-b border-slate-100 bg-gradient-to-r from-amber-50/75 via-white to-white px-4 py-3.5 sm:px-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white shadow-xs">
            <TrainFront className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 id="journey-details-heading" className="text-base font-bold text-slate-900">
              Journey Details <span className="text-xs font-medium text-amber-800">(यात्रा विवरण)</span>
            </h2>
            <p className="text-xs text-slate-500">
              <span className="font-tabular font-semibold text-slate-700">
                {totalCount} / {TOTAL_MAX_JOURNEYS}
              </span>{' '}
              entries · Page 1 fits up to {PAGE1_MAX_JOURNEYS}, Page 2 fits up to {PAGE2_MAX_JOURNEYS}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onAddJourney}
            className="inline-flex min-h-[44px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0B2340] to-[#15467A] px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:from-[#102f54] hover:to-[#1a5592] active:scale-[0.98] transition whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            ADD JOURNEY
          </button>

          {totalCount > 0 && (
            <button
              type="button"
              onClick={onClearAllJourneys}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-50 active:scale-[0.98] transition whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              CLEAR ALL JOURNEY ENTRIES
            </button>
          )}
        </div>
      </div>

      <div className="p-4 sm:p-6">

      {/* Explicit Capacity Overflow Warning (Never silently hide/delete excess entries) */}
      {summary.overflowCount > 0 && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
          <div>
            <p className="font-bold">
              Two-Page Form Capacity Exceeded ({totalCount} entries entered; maximum {TOTAL_MAX_JOURNEYS} fit on two A4 landscape pages)
            </p>
            <p className="mt-1 text-xs leading-relaxed text-amber-900">
              The official Indian Railways two-page GA-31 layout fits{' '}
              <strong>{PAGE1_MAX_JOURNEYS} entries on Page 1</strong> and{' '}
              <strong>{PAGE2_MAX_JOURNEYS} entries on Page 2</strong> without shrinking typography.
              Currently <strong>{summary.overflowCount}</strong>{' '}
              {summary.overflowCount === 1 ? 'entry exceeds' : 'entries exceed'} the two-page table
              limit (marked below). Please reduce the number of entries to {TOTAL_MAX_JOURNEYS} or
              prepare a separate continuation journal for the remaining entries. No entry has been
              deleted.
            </p>
          </div>
        </div>
      )}

      {/* Empty State */}
      {totalCount === 0 ? (
        <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-6 py-10 text-center">
          <p className="text-sm font-semibold text-slate-800">No journey entries added yet</p>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            Tap <strong>ADD JOURNEY</strong> to record date, train/road mode, departure &amp; arrival
            times, stations, KMs, days/nights, and purpose of journey. Default TA rate is ₹625/day
            and fully editable.
          </p>
          <button
            type="button"
            onClick={onAddJourney}
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F2942] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#163a5c] transition"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add First Journey
          </button>
        </div>
      ) : (
        <>
          {/* Mobile-First Touch Cards (< lg) */}
          <div className="mt-4 space-y-3 lg:hidden">
            {summary.rows.map((row, idx) => {
              const isOverflow = idx >= TOTAL_MAX_JOURNEYS;
              const pageTag =
                idx < PAGE1_MAX_JOURNEYS
                  ? 'Page 1'
                  : idx < TOTAL_MAX_JOURNEYS
                  ? 'Page 2'
                  : 'Exceeds 2-Page Limit';
              const hasRet =
                row.hasReturnLeg &&
                Boolean(
                  row.returnTimeLeft || row.returnTimeArrived || row.returnStationFrom || row.returnStationTo
                );

              return (
                <article
                  key={row.id}
                  className={`rounded-xl border p-4 ${
                    isOverflow ? 'border-amber-300 bg-amber-50/40' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-tabular font-semibold text-slate-900">
                          #{idx + 1}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-tabular font-semibold text-slate-800">
                          {formatDateIndian(row.date) || 'No date'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className={isOverflow ? 'font-semibold text-amber-800' : ''}>
                          {pageTag}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {row.stationFrom || '—'} → {row.stationTo || '—'}
                        {row.trainNo ? (
                          <span className="ml-1.5 text-xs font-normal text-slate-500">
                            ({row.trainNo})
                          </span>
                        ) : null}
                      </p>
                      {(row.timeLeft || row.timeArrived) && (
                        <p className="font-tabular text-xs text-slate-600">
                          Out: {row.timeLeft || '--:--'} → {row.timeArrived || '--:--'}
                        </p>
                      )}
                      {hasRet && (
                        <p className="font-tabular text-xs text-slate-600">
                          Ret: {row.returnStationFrom || '—'} → {row.returnStationTo || '—'} (
                          {row.returnTimeLeft || '--:--'} → {row.returnTimeArrived || '--:--'})
                        </p>
                      )}
                    </div>

                    <div className="text-right">
                      <div className="font-tabular text-base font-bold text-[#0F2942]">
                        ₹{formatIndianCurrency(row.amountPaise)}
                      </div>
                      <div className="font-tabular text-xs text-slate-500">
                        {row.daysFormatted || '0.0'} day × ₹{row.rate || '0'}
                      </div>
                    </div>
                  </div>

                  {row.objectOfJourney && (
                    <p className="mt-2 text-xs text-slate-700 leading-relaxed">
                      {row.objectOfJourney}
                    </p>
                  )}

                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs text-slate-500">
                    <span className="font-tabular">
                      KMs: {row.distanceKm || '—'}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onEditJourney(row)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        EDIT JOURNEY
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteJourney(row.id)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        DELETE
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop 12-Column Bilingual Official-Sequence Table (>= lg) */}
          <div className="mt-4 hidden lg:block overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-xs">
              <thead className="bg-slate-50 text-slate-800">
                <tr>
                  <th className="border-b border-r border-slate-200 px-2 py-2 text-center font-semibold">
                    <div>{c.monthDateHi}</div>
                    <div className="text-[11px] font-medium text-slate-500">{c.monthDateEn}</div>
                  </th>
                  <th className="border-b border-r border-slate-200 px-2 py-2 text-center font-semibold">
                    <div>{c.trainNoHi}</div>
                    <div className="text-[11px] font-medium text-slate-500">
                      {c.trainNoEn1} {c.trainNoEn2}
                    </div>
                  </th>
                  <th className="border-b border-r border-slate-200 px-2 py-2 text-center font-semibold">
                    <div>{c.timeLeftHi}</div>
                    <div className="text-[11px] font-medium text-slate-500">{c.timeLeftEn}</div>
                  </th>
                  <th className="border-b border-r border-slate-200 px-2 py-2 text-center font-semibold">
                    <div>{c.timeArrivedHi}</div>
                    <div className="text-[11px] font-medium text-slate-500">{c.timeArrivedEn}</div>
                  </th>
                  <th className="border-b border-r border-slate-200 px-2 py-2 text-center font-semibold">
                    <div>{c.fromHi}</div>
                    <div className="text-[11px] font-medium text-slate-500">{c.fromEn}</div>
                  </th>
                  <th className="border-b border-r border-slate-200 px-2 py-2 text-center font-semibold">
                    <div>{c.toHi}</div>
                    <div className="text-[11px] font-medium text-slate-500">{c.toEn}</div>
                  </th>
                  <th className="border-b border-r border-slate-200 px-2 py-2 text-center font-semibold">
                    <div>{c.kmsHi}</div>
                    <div className="text-[11px] font-medium text-slate-500">{c.kmsEn}</div>
                  </th>
                  <th className="border-b border-r border-slate-200 px-2 py-2 text-center font-semibold">
                    <div>{c.daysHi}</div>
                    <div className="text-[11px] font-medium text-slate-500">{c.daysEn}</div>
                  </th>
                  <th className="border-b border-r border-slate-200 px-2 py-2 text-left font-semibold min-w-[160px]">
                    <div>{c.objectHi}</div>
                    <div className="text-[11px] font-medium text-slate-500">{c.objectEn}</div>
                  </th>
                  <th className="border-b border-r border-slate-200 px-2 py-2 text-right font-semibold">
                    <div>{c.rateHi}</div>
                    <div className="text-[11px] font-medium text-slate-500">{c.rateEn}</div>
                  </th>
                  <th className="border-b border-r border-slate-200 px-2 py-2 text-right font-semibold">
                    <div>{c.rsHi}</div>
                    <div className="text-[11px] font-medium text-slate-500">{c.rsEn}</div>
                  </th>
                  <th className="border-b border-r border-slate-200 px-2 py-2 text-right font-semibold">
                    <div>{c.pHi}</div>
                    <div className="text-[11px] font-medium text-slate-500">{c.pEn}</div>
                  </th>
                  <th className="border-b border-slate-200 px-2 py-2 text-center font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {summary.rows.map((row, idx) => {
                  const isOverflow = idx >= TOTAL_MAX_JOURNEYS;
                  const hasRet =
                    row.hasReturnLeg &&
                    Boolean(
                      row.returnTimeLeft ||
                        row.returnTimeArrived ||
                        row.returnStationFrom ||
                        row.returnStationTo
                    );
                  return (
                    <tr
                      key={row.id}
                      className={`hover:bg-slate-50/80 ${isOverflow ? 'bg-amber-50/60' : ''}`}
                    >
                      <td className="border-r border-slate-200 px-2 py-2 text-center font-tabular whitespace-nowrap">
                        <div>{formatDateIndian(row.date) || '—'}</div>
                        <div
                          className={`text-[10px] ${
                            isOverflow ? 'font-bold text-amber-800' : 'text-slate-400'
                          }`}
                        >
                          {idx < PAGE1_MAX_JOURNEYS
                            ? 'P1'
                            : idx < TOTAL_MAX_JOURNEYS
                            ? 'P2'
                            : 'Overflow'}
                        </div>
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2 text-center">
                        <div>{row.trainNo || '—'}</div>
                        {hasRet && (
                          <div className="text-slate-500">{row.returnTrainNo || row.trainNo}</div>
                        )}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2 text-center font-tabular">
                        <div>{row.timeLeft || '—'}</div>
                        {hasRet && <div className="text-slate-500">{row.returnTimeLeft}</div>}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2 text-center font-tabular">
                        <div>{row.timeArrived || '—'}</div>
                        {hasRet && <div className="text-slate-500">{row.returnTimeArrived}</div>}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2 text-center">
                        <div>{row.stationFrom || '—'}</div>
                        {hasRet && <div className="text-slate-500">{row.returnStationFrom}</div>}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2 text-center">
                        <div>{row.stationTo || '—'}</div>
                        {hasRet && <div className="text-slate-500">{row.returnStationTo}</div>}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2 text-center font-tabular">
                        {row.distanceKm || '—'}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2 text-center font-tabular font-semibold">
                        {row.daysFormatted || '0.0'}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2 text-left text-slate-700">
                        {row.objectOfJourney || '—'}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2 text-right font-tabular">
                        {row.rateDisplay || '—'}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2 text-right font-tabular font-semibold text-slate-900">
                        {row.rupees}
                      </td>
                      <td className="border-r border-slate-200 px-2 py-2 text-right font-tabular text-slate-700">
                        {String(row.paise).padStart(2, '0')}
                      </td>
                      <td className="px-2 py-2 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditJourney(row)}
                            title="Edit Journey"
                            aria-label={`Edit journey ${idx + 1}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 transition"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteJourney(row.id)}
                            title="Delete Journey"
                            aria-label={`Delete journey ${idx + 1}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-red-600 hover:bg-red-50 hover:text-red-800 transition"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
      </div>
    </section>
  );
};
