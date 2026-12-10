import React from 'react';
import {CalculatedJourneyRow, EmployeeDetails, JournalSummary} from '../types/journal';
import {OFFICIAL_FORM_TEXT, TABLE_COL_WIDTHS_PCT} from '../utils/officialFormText';
import {
  formatDateIndian,
  formatScaleWithLevel,
  getActiveLeaveLines,
  getActiveOptionalMetaLines,
} from '../utils/taCalculator';

interface OfficialJournalPrintViewProps {
  employee: EmployeeDetails;
  summary: JournalSummary;
}

const colWidths = TABLE_COL_WIDTHS_PCT;

const BilingualHeaderRows: React.FC = () => {
  const c = OFFICIAL_FORM_TEXT.columns;
  return (
    <thead>
      <tr>
        <th
          rowSpan={2}
          style={{width: `${colWidths[0]}%`}}
          className="border border-black px-0.5 py-1 text-center font-normal leading-tight"
        >
          <div>{c.monthDateHi}</div>
          <div>{c.monthDateEn}</div>
        </th>
        <th
          rowSpan={2}
          style={{width: `${colWidths[1]}%`}}
          className="border border-black px-0.5 py-1 text-center font-normal leading-tight"
        >
          <div>{c.trainNoHi}</div>
          <div>{c.trainNoEn1}</div>
          <div>{c.trainNoEn2}</div>
        </th>
        <th
          rowSpan={2}
          style={{width: `${colWidths[2]}%`}}
          className="border border-black px-0.5 py-1 text-center font-normal leading-tight"
        >
          <div>{c.timeLeftHi}</div>
          <div>{c.timeLeftEn}</div>
        </th>
        <th
          rowSpan={2}
          style={{width: `${colWidths[3]}%`}}
          className="border border-black px-0.5 py-1 text-center font-normal leading-tight"
        >
          <div>{c.timeArrivedHi}</div>
          <div>{c.timeArrivedEn}</div>
        </th>
        <th
          colSpan={2}
          style={{width: `${colWidths[4] + colWidths[5]}%`}}
          className="border border-black px-0.5 py-0.5 text-center font-normal leading-tight"
        >
          {c.stationTop}
        </th>
        <th
          rowSpan={2}
          style={{width: `${colWidths[6]}%`}}
          className="border border-black px-0.5 py-1 text-center font-normal leading-tight"
        >
          <div>{c.kmsHi}</div>
          <div>{c.kmsEn}</div>
        </th>
        <th
          rowSpan={2}
          style={{width: `${colWidths[7]}%`}}
          className="border border-black px-0.5 py-1 text-center font-normal leading-tight"
        >
          <div>{c.daysHi}</div>
          <div>{c.daysEn}</div>
        </th>
        <th
          rowSpan={2}
          style={{width: `${colWidths[8]}%`}}
          className="border border-black px-0.5 py-1 text-center font-normal leading-tight"
        >
          <div>{c.objectHi}</div>
          <div>{c.objectEn}</div>
        </th>
        <th
          rowSpan={2}
          style={{width: `${colWidths[9]}%`}}
          className="border border-black px-0.5 py-1 text-center font-normal leading-tight"
        >
          <div>{c.rateHi}</div>
          <div>{c.rateEn}</div>
        </th>
        <th
          rowSpan={2}
          style={{width: `${colWidths[10]}%`}}
          className="border border-black px-0.5 py-1 text-center font-normal leading-tight"
        >
          <div>{c.rsHi}</div>
          <div>{c.rsEn}</div>
        </th>
        <th
          rowSpan={2}
          style={{width: `${colWidths[11]}%`}}
          className="border border-black px-0.5 py-1 text-center font-normal leading-tight"
        >
          <div>{c.pHi}</div>
          <div>{c.pEn}</div>
        </th>
      </tr>
      <tr>
        <th
          style={{width: `${colWidths[4]}%`}}
          className="border border-black px-0.5 py-0.5 text-center font-normal leading-tight"
        >
          <div>{c.fromHi}</div>
          <div>{c.fromEn}</div>
        </th>
        <th
          style={{width: `${colWidths[5]}%`}}
          className="border border-black px-0.5 py-0.5 text-center font-normal leading-tight"
        >
          <div>{c.toHi}</div>
          <div>{c.toEn}</div>
        </th>
      </tr>
    </thead>
  );
};

const JourneyTableRow: React.FC<{row: CalculatedJourneyRow; rowHeightMm: number}> = ({
  row,
  rowHeightMm,
}) => {
  const hasRet =
    row.hasReturnLeg &&
    Boolean(
      row.returnTrainNo.trim() ||
        row.returnTimeLeft.trim() ||
        row.returnTimeArrived.trim() ||
        row.returnStationFrom.trim() ||
        row.returnStationTo.trim()
    );

  return (
    <tr style={{height: `${rowHeightMm}mm`}}>
      <td className="border border-black px-0.5 text-center align-middle text-[9.5px] leading-tight">
        {formatDateIndian(row.date)}
      </td>
      <td className="border border-black px-0.5 text-center align-middle text-[8.5px] leading-tight">
        <div>{row.trainNo}</div>
        {hasRet && <div>{row.returnTrainNo || row.trainNo}</div>}
      </td>
      <td className="border border-black px-0.5 text-center align-middle text-[8.5px] leading-tight">
        <div>{row.timeLeft}</div>
        {hasRet && <div>{row.returnTimeLeft}</div>}
      </td>
      <td className="border border-black px-0.5 text-center align-middle text-[8.5px] leading-tight">
        <div>{row.timeArrived}</div>
        {hasRet && <div>{row.returnTimeArrived}</div>}
      </td>
      <td className="border border-black px-0.5 text-center align-middle text-[8.5px] leading-tight">
        <div>{row.stationFrom}</div>
        {hasRet && <div>{row.returnStationFrom}</div>}
      </td>
      <td className="border border-black px-0.5 text-center align-middle text-[8.5px] leading-tight">
        <div>{row.stationTo}</div>
        {hasRet && <div>{row.returnStationTo}</div>}
      </td>
      <td className="border border-black px-0.5 text-center align-middle text-[9px] leading-tight">
        {row.distanceKm}
      </td>
      <td className="border border-black px-0.5 text-center align-middle text-[9.5px] leading-tight">
        {row.daysFormatted ? `${row.daysFormatted} DAY` : ''}
      </td>
      <td className="border border-black px-1 text-left align-middle text-[8.5px] leading-tight">
        <div className="line-clamp-2">{row.objectOfJourney}</div>
      </td>
      <td className="border border-black px-0.5 text-center align-middle text-[9.5px] leading-tight">
        {row.rateDisplay}
      </td>
      <td className="border border-black px-0.5 text-center align-middle text-[9.5px] leading-tight">
        {row.rupeesDisplay}
      </td>
      <td className="border border-black px-0.5 text-center align-middle text-[9.5px] leading-tight">
        {row.paiseDisplay}
      </td>
    </tr>
  );
};

const BlankTableRow: React.FC<{rowHeightMm: number}> = ({rowHeightMm}) => (
  <tr style={{height: `${rowHeightMm}mm`}}>
    {Array.from({length: 12}).map((_, idx) => (
      <td key={idx} className="border border-black" />
    ))}
  </tr>
);

/**
 * Vector HTML two-page A4 landscape view rendered ONLY during native browser printing
 * (@media print) so physical prints use native vector Noto Sans Devanagari fonts at full printer resolution.
 */
export const OfficialJournalPrintView: React.FC<OfficialJournalPrintViewProps> = ({
  employee,
  summary,
}) => {
  const railwayHeader = employee.railway.trim() || OFFICIAL_FORM_TEXT.defaultRailwayHeader;
  const page1TotalRowIdx =
    summary.page1Rows.length > 0
      ? summary.page1Rows.length <= 13
        ? summary.page1Rows.length + 1
        : 14
      : -1;

  const page2GrandTotalRowIdx =
    summary.rows.length > 0
      ? summary.page2Rows.length === 0
        ? 4
        : Math.min(summary.page2Rows.length + 1, 13)
      : -1;

  const page2WordsRowIdx =
    page2GrandTotalRowIdx >= 0 ? Math.min(page2GrandTotalRowIdx + 1, 14) : -1;

  const metaLines = getActiveOptionalMetaLines(employee);
  const leaveLines = getActiveLeaveLines(employee);
  const hasAnyEmployeeInput = Object.values(employee).some((v) => v.trim().length > 0);
  const placeLeaveOnLeft =
    leaveLines.length > 0 && metaLines.length + leaveLines.length + 1 > 5;

  const scaleWithLevel = formatScaleWithLevel(employee.scaleOfPay, employee.payLevel);
  const showDesignation = !hasAnyEmployeeInput || Boolean(employee.designation.trim());
  const showPay = !hasAnyEmployeeInput || Boolean(employee.pay.trim());
  const showScale = !hasAnyEmployeeInput || Boolean(scaleWithLevel);
  const showDoa = !hasAnyEmployeeInput || Boolean(employee.dateOfAppointment.trim());
  const showRule = !hasAnyEmployeeInput || Boolean(employee.ruleByWhichGoverned.trim());
  const showLine3 = showScale || showDoa || showRule;
  const page1RowHeightMm = showLine3 ? 8.7 : 9.05;

  return (
    <div className="print-only-journal hidden font-bilingual text-black bg-white">
      {/* ==================== PAGE 1: ORIGINAL FRONT PAGE ==================== */}
      <section className="ta-a4-page flex flex-col justify-between bg-white text-black">
        <div>
          {/* Top Form Code + Optional Metadata + Structured Leave Details + Centered Heading */}
          <div className="relative mb-1 min-h-[20mm]">
            {/* Top-Left Leave Details when combined metadata+leaves exceed Top-Right capacity */}
            {placeLeaveOnLeft && leaveLines.length > 0 && (
              <div className="absolute top-0 left-0 max-w-[82mm] text-left text-[8.5px] leading-tight">
                <div className="font-bold">अवकाश विवरण / Leave Details:</div>
                {leaveLines.map((lv, idx) => (
                  <div key={idx} className="flex gap-1">
                    <span className="font-bold min-w-[20mm] shrink-0">{lv.label}</span>
                    <span>:</span>
                    <span>{lv.value}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="text-center pt-1.5 px-[78mm]">
              <div className="text-[13px] font-bold leading-snug">{railwayHeader}</div>
              <div className="text-[14px] font-bold tracking-tight mt-0.5">
                {OFFICIAL_FORM_TEXT.journalTitle}
              </div>
            </div>

            <div className="absolute top-0 right-0 max-w-[82mm] text-right text-[8.5px] leading-tight">
              <div>{OFFICIAL_FORM_TEXT.formCodeLine1}</div>
              <div>{OFFICIAL_FORM_TEXT.formCodeLine2}</div>
              {metaLines.map((m, i) => (
                <div key={`m-${i}`} className="font-bold text-[9px]">
                  {m.label} : {m.value}
                </div>
              ))}
              {!placeLeaveOnLeft && leaveLines.length > 0 && (
                <>
                  <div className="font-bold text-[8.5px] mt-0.5">अवकाश विवरण / Leave Details:</div>
                  {leaveLines.map((lv, i) => (
                    <div key={`lv-${i}`} className="text-[8.5px]">
                      <span className="font-bold">{lv.label}</span> : {lv.value}
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>

          {/* Official Header Lines (Smart conditional handling of empty optional fields) */}
          <div className="space-y-1 text-[10.5px] leading-snug mb-1.5">
            <div className="flex flex-wrap items-baseline gap-x-1.5">
              <span className="inline-block min-w-[24mm] border-b border-black text-center font-bold px-1">
                {employee.branch || '\u00A0'}
              </span>
              <span>{OFFICIAL_FORM_TEXT.branchLabel}</span>
              <span>{OFFICIAL_FORM_TEXT.divisionHqLabel}</span>
              <span className="inline-block flex-1 min-w-[44mm] border-b border-black text-center font-bold px-1">
                {employee.divisionHeadquarters || '\u00A0'}
              </span>
              <span>{OFFICIAL_FORM_TEXT.journalDutiesLabel}</span>
            </div>

            <div className="flex flex-wrap items-baseline gap-x-1.5">
              <span>{OFFICIAL_FORM_TEXT.performedByPrefix}</span>
              <span className="inline-block flex-1 min-w-[42mm] border-b border-black text-center font-bold px-1">
                {employee.performedBy || '\u00A0'}
              </span>
              <span>{OFFICIAL_FORM_TEXT.allowanceForLabel}</span>
              <span className="inline-block min-w-[20mm] border-b border-black text-center font-bold px-1">
                {employee.claimMonth || '\u00A0'}
              </span>
              <span>/</span>
              <span className="inline-block min-w-[14mm] border-b border-black text-center font-bold px-1">
                {employee.claimYear || '\u00A0'}
              </span>
              <span>{OFFICIAL_FORM_TEXT.isClaimedLabel}</span>
              {showDesignation && (
                <>
                  <span className="inline-block min-w-[20mm] border-b border-black text-center font-bold px-1">
                    {employee.designation || '\u00A0'}
                  </span>
                  <span>{OFFICIAL_FORM_TEXT.designationLabel}</span>
                </>
              )}
              {showPay && (
                <>
                  <span className="inline-block min-w-[18mm] border-b border-black text-center font-bold px-1">
                    {employee.pay || '\u00A0'}
                  </span>
                  <span>{OFFICIAL_FORM_TEXT.payLabel}</span>
                </>
              )}
            </div>

            {showLine3 && (
              <div className="flex flex-wrap items-baseline gap-x-1.5">
                {showScale && (
                  <>
                    <span className="inline-block min-w-[38mm] border-b border-black text-center font-bold px-1">
                      {scaleWithLevel || '\u00A0'}
                    </span>
                    <span>{OFFICIAL_FORM_TEXT.scaleOfPayLabel}</span>
                  </>
                )}
                {showDoa && (
                  <>
                    <span className="inline-block min-w-[28mm] border-b border-black text-center font-bold px-1">
                      {formatDateIndian(employee.dateOfAppointment) || '\u00A0'}
                    </span>
                    <span>{OFFICIAL_FORM_TEXT.dateOfAppointmentLabel}</span>
                  </>
                )}
                {showRule && (
                  <>
                    <span className="inline-block flex-1 min-w-[22mm] border-b border-black text-center font-bold px-1">
                      {employee.ruleByWhichGoverned || '\u00A0'}
                    </span>
                    <span>{OFFICIAL_FORM_TEXT.ruleGovernedLabel}</span>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Page 1 12-Column Bilingual Table (15 rows) */}
          <table className="w-full border-collapse table-fixed text-[9px]">
            <BilingualHeaderRows />
            <tbody>
              {Array.from({length: 15}).map((_, rIdx) => {
                if (rIdx < summary.page1Rows.length) {
                  return (
                    <JourneyTableRow
                      key={summary.page1Rows[rIdx].id}
                      row={summary.page1Rows[rIdx]}
                      rowHeightMm={page1RowHeightMm}
                    />
                  );
                }
                if (rIdx === page1TotalRowIdx) {
                  const lbl = summary.hasContinuationEntries ? 'C/F =' : 'TOTAL =';
                  return (
                    <tr
                      key={`p1-total-${rIdx}`}
                      style={{height: `${page1RowHeightMm}mm`}}
                      className="font-bold"
                    >
                      <td className="border border-black" />
                      <td className="border border-black" />
                      <td className="border border-black" />
                      <td className="border border-black" />
                      <td className="border border-black" />
                      <td className="border border-black" />
                      <td className="border border-black text-center text-[9px]">{lbl}</td>
                      <td className="border border-black text-center text-[9.5px]">
                        {summary.page1SubtotalDaysFormatted} DAYS
                      </td>
                      <td className="border border-black" />
                      <td className="border border-black text-center text-[9px]">{lbl}</td>
                      <td className="border border-black text-center text-[10px]">
                        {summary.page1SubtotalRupees}
                      </td>
                      <td className="border border-black text-center text-[9.5px]">
                        {String(summary.page1SubtotalP).padStart(2, '0')}/-
                      </td>
                    </tr>
                  );
                }
                return <BlankTableRow key={`p1-blank-${rIdx}`} rowHeightMm={page1RowHeightMm} />;
              })}
            </tbody>
          </table>
        </div>

        <div className="text-right text-[10.5px] font-bold pr-2 pt-1">
          {OFFICIAL_FORM_TEXT.ptoLabel}
        </div>
      </section>

      {/* ==================== PAGE 2: CONTINUATION / BACK PAGE ==================== */}
      <section className="ta-a4-page flex flex-col justify-between bg-white text-black">
        <div>
          <table className="w-full border-collapse table-fixed text-[9px] mt-1">
            <BilingualHeaderRows />
            <tbody>
              {Array.from({length: 15}).map((_, rIdx) => {
                // Row 0: B/F from Page 1
                if (rIdx === 0 && summary.page1Rows.length > 0) {
                  return (
                    <tr key="p2-bf" style={{height: '7.8mm'}}>
                      <td className="border border-black" />
                      <td className="border border-black" />
                      <td className="border border-black" />
                      <td className="border border-black text-center font-bold text-[9.5px]">B/F</td>
                      <td className="border border-black" />
                      <td className="border border-black" />
                      <td className="border border-black" />
                      <td className="border border-black text-center text-[9.5px]">
                        {summary.page1SubtotalDaysFormatted} DAYS
                      </td>
                      <td className="border border-black" />
                      <td className="border border-black text-center text-[9.5px]">
                        {summary.commonRateDisplay}
                      </td>
                      <td className="border border-black text-center text-[9.5px]">
                        {summary.page1SubtotalRupees}
                      </td>
                      <td className="border border-black text-center text-[9.5px]">
                        {String(summary.page1SubtotalP).padStart(2, '0')}/-
                      </td>
                    </tr>
                  );
                }

                // Continuation rows (indices 1 .. page2Rows.length)
                const contIdx = rIdx - 1;
                if (contIdx >= 0 && contIdx < summary.page2Rows.length) {
                  return (
                    <JourneyTableRow
                      key={summary.page2Rows[contIdx].id}
                      row={summary.page2Rows[contIdx]}
                      rowHeightMm={7.8}
                    />
                  );
                }

                // Grand Total Row
                if (rIdx === page2GrandTotalRowIdx) {
                  return (
                    <tr key="p2-grand-total" style={{height: '7.8mm'}} className="font-bold">
                      <td className="border border-black" />
                      <td className="border border-black" />
                      <td className="border border-black" />
                      <td className="border border-black" />
                      <td className="border border-black" />
                      <td className="border border-black" />
                      <td className="border border-black text-center text-[9px]">TOTAL =</td>
                      <td className="border border-black text-center text-[9.5px]">
                        {summary.totalDaysFormatted} DAYS
                      </td>
                      <td className="border border-black" />
                      <td className="border border-black text-center text-[9px]">TOTAL =</td>
                      <td className="border border-black text-center text-[10px]">
                        {summary.totalRupees}
                      </td>
                      <td className="border border-black text-center text-[9.5px]">
                        {String(summary.totalPaise).padStart(2, '0')}/-
                      </td>
                    </tr>
                  );
                }

                // Amount in Words Row
                if (rIdx === page2WordsRowIdx) {
                  return (
                    <tr key="p2-words" style={{height: '7.8mm'}}>
                      {Array.from({length: 8}).map((_, cIdx) => (
                        <td key={cIdx} className="border border-black" />
                      ))}
                      <td
                        colSpan={4}
                        className="border border-black px-1 text-center align-middle text-[9px] font-bold"
                      >
                        ({summary.amountInWords})
                      </td>
                    </tr>
                  );
                }

                return <BlankTableRow key={`p2-blank-${rIdx}`} rowHeightMm={7.8} />;
              })}
            </tbody>
          </table>
        </div>

        {/* Official Bilingual Declaration, Signatures & Notes */}
        <div className="pt-2 text-[9.3px] leading-[1.35]">
          <p className="indent-6">
            {OFFICIAL_FORM_TEXT.declaration.p1HiPrefix}{' '}
            <span className="inline-block min-w-[44mm] border-b border-black text-center font-bold px-1">
              {employee.performedBy || '\u00A0'}
            </span>{' '}
            {OFFICIAL_FORM_TEXT.declaration.p1HiSuffix}{' '}
            {OFFICIAL_FORM_TEXT.declaration.p1EnPrefix}{' '}
            <span className="inline-block min-w-[44mm] border-b border-black text-center font-bold px-1">
              {employee.performedBy || '\u00A0'}
            </span>{' '}
            {OFFICIAL_FORM_TEXT.declaration.p1EnSuffix}
          </p>
          <p className="indent-6 mt-1">{OFFICIAL_FORM_TEXT.declaration.p2Hi}</p>
          <p className="indent-6">{OFFICIAL_FORM_TEXT.declaration.p2En}</p>

          {/* 4 Official Signature Headings */}
          <div className="mt-6 flex items-end justify-between font-bold text-[9.5px]">
            <span>{OFFICIAL_FORM_TEXT.signatures[0]}</span>
            <span>{OFFICIAL_FORM_TEXT.signatures[1]}</span>
            <span>{OFFICIAL_FORM_TEXT.signatures[2]}</span>
            <span>{OFFICIAL_FORM_TEXT.signatures[3]}</span>
          </div>

          {/* Official Bilingual Notes */}
          <div className="mt-2.5 pl-2 space-y-0.5 text-[8.8px] leading-[1.3]">
            <div>{OFFICIAL_FORM_TEXT.notes.note1Hi}</div>
            <div>{OFFICIAL_FORM_TEXT.notes.note1En}</div>
            <div>{OFFICIAL_FORM_TEXT.notes.note2Hi}</div>
            <div>{OFFICIAL_FORM_TEXT.notes.note2En}</div>
          </div>
        </div>
      </section>
    </div>
  );
};
