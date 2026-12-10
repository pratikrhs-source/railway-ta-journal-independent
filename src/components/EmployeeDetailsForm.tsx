import React from 'react';
import {UserSquare2} from 'lucide-react';
import {
  EmployeeDetails,
  MONTHS,
  PAY_LEVEL_OPTIONS,
  RAILWAY_PRESETS,
} from '../types/journal';

interface EmployeeDetailsFormProps {
  employee: EmployeeDetails;
  onChange: <K extends keyof EmployeeDetails>(field: K, value: EmployeeDetails[K]) => void;
}

const inputBase =
  'w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#15467A] focus:outline-none focus:ring-2 focus:ring-[#15467A]/15 transition';

const labelBase = 'block text-xs font-semibold text-slate-700 mb-1.5';

export const EmployeeDetailsForm: React.FC<EmployeeDetailsFormProps> = ({
  employee,
  onChange,
}) => {
  const matchedLevelPreset = PAY_LEVEL_OPTIONS.find(
    (opt) => opt.toLowerCase() === employee.payLevel.trim().toLowerCase()
  );

  return (
    <section
      id="employee-details"
      aria-labelledby="employee-details-heading"
      className="rounded-2xl border border-slate-200/90 bg-white shadow-sm overflow-hidden"
    >
      {/* Visually Distinct Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-gradient-to-r from-sky-50/80 via-white to-white px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0F2F56] text-white shadow-xs">
            <UserSquare2 className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 id="employee-details-heading" className="text-base font-bold text-slate-900">
              Employee &amp; Establishment Details
            </h2>
            <p className="text-xs text-slate-500">
              Starts completely blank for each employee · Empty optional fields are hidden in the PDF.
            </p>
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {/* 1. Railway */}
          <div className="sm:col-span-2 lg:col-span-2">
            <label htmlFor="emp-railway" className={labelBase}>
              1. Railway (E. Rly. / E.C. Rly. etc.)
            </label>
            <input
              id="emp-railway"
              type="text"
              list="railway-presets"
              value={employee.railway}
              onChange={(e) => onChange('railway', e.target.value)}
              placeholder="Select or Enter Railway"
              autoComplete="off"
              className={inputBase}
            />
            <datalist id="railway-presets">
              {RAILWAY_PRESETS.map((preset) => (
                <option key={preset} value={preset} />
              ))}
            </datalist>
          </div>

          {/* 2. Branch */}
          <div>
            <label htmlFor="emp-branch" className={labelBase}>
              2. Branch <span className="font-normal text-slate-500">(शाखा)</span>
            </label>
            <input
              id="emp-branch"
              type="text"
              value={employee.branch}
              onChange={(e) => onChange('branch', e.target.value)}
              placeholder="Enter Branch"
              autoComplete="off"
              className={inputBase}
            />
          </div>

          {/* 3. Division Headquarters */}
          <div className="sm:col-span-2 lg:col-span-1">
            <label htmlFor="emp-division-hq" className={labelBase}>
              3. Division Headquarters{' '}
              <span className="font-normal text-slate-500">(डिवीजन का सदर मुकाम)</span>
            </label>
            <input
              id="emp-division-hq"
              type="text"
              value={employee.divisionHeadquarters}
              onChange={(e) => onChange('divisionHeadquarters', e.target.value)}
              placeholder="Enter Division Headquarters"
              autoComplete="off"
              className={inputBase}
            />
          </div>

          {/* 4. Performed by Shri */}
          <div>
            <label htmlFor="emp-performed-by" className={labelBase}>
              4. Performed by Shri <span className="font-normal text-slate-500">(श्री)</span>
            </label>
            <input
              id="emp-performed-by"
              type="text"
              value={employee.performedBy}
              onChange={(e) => onChange('performedBy', e.target.value)}
              placeholder="Enter Employee Name"
              autoComplete="off"
              className={inputBase}
            />
          </div>

          {/* 5. Designation */}
          <div>
            <label htmlFor="emp-designation" className={labelBase}>
              5. Designation <span className="font-normal text-slate-500">(पद)</span>
            </label>
            <input
              id="emp-designation"
              type="text"
              value={employee.designation}
              onChange={(e) => onChange('designation', e.target.value)}
              placeholder="Enter Designation"
              autoComplete="off"
              className={inputBase}
            />
          </div>

          {/* 6. Month & Year for which TA is claimed */}
          <div className="grid grid-cols-5 gap-2">
            <div className="col-span-3">
              <label htmlFor="emp-claim-month" className={labelBase}>
                6. Claim Month
              </label>
              <select
                id="emp-claim-month"
                value={employee.claimMonth}
                onChange={(e) => onChange('claimMonth', e.target.value)}
                className={inputBase}
              >
                <option value="">Select Month</option>
                {MONTHS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-2">
              <label htmlFor="emp-claim-year" className={labelBase}>
                Year
              </label>
              <input
                id="emp-claim-year"
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={employee.claimYear}
                onChange={(e) => onChange('claimYear', e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="Enter Year"
                autoComplete="off"
                className={`${inputBase} font-tabular`}
              />
            </div>
          </div>

          {/* 7. Pay */}
          <div>
            <label htmlFor="emp-pay" className={labelBase}>
              7. Pay <span className="font-normal text-slate-500">(वेतन)</span>
            </label>
            <input
              id="emp-pay"
              type="text"
              inputMode="numeric"
              value={employee.pay}
              onChange={(e) => onChange('pay', e.target.value)}
              placeholder="Enter Basic Pay"
              autoComplete="off"
              className={`${inputBase} font-tabular`}
            />
          </div>

          {/* 8. Scale of Pay & Level (7th CPC) side by side */}
          <div className="sm:col-span-2 lg:col-span-2 grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-7">
              <label htmlFor="emp-scale-pay" className={labelBase}>
                8. Scale of Pay <span className="font-normal text-slate-500">(वेतन मान)</span>
              </label>
              <input
                id="emp-scale-pay"
                type="text"
                value={employee.scaleOfPay}
                onChange={(e) => onChange('scaleOfPay', e.target.value)}
                placeholder="Enter Scale of Pay"
                autoComplete="off"
                className={inputBase}
              />
            </div>

            <div className="sm:col-span-5">
              <label htmlFor="emp-pay-level" className={labelBase}>
                Level <span className="font-normal text-slate-500">(7th CPC)</span>
              </label>
              <div className="flex gap-1.5">
                <input
                  id="emp-pay-level"
                  type="text"
                  list="pay-level-options"
                  value={employee.payLevel}
                  onChange={(e) => onChange('payLevel', e.target.value)}
                  placeholder="Select or Enter Level"
                  autoComplete="off"
                  className={inputBase}
                />
                <select
                  aria-label="Select Pay Level (7th CPC)"
                  value={matchedLevelPreset ?? ''}
                  onChange={(e) => {
                    if (e.target.value) {
                      onChange('payLevel', e.target.value);
                    }
                  }}
                  className="min-h-[44px] w-[42px] shrink-0 rounded-xl border border-slate-300 bg-slate-50 px-1.5 text-xs font-semibold text-slate-700 focus:border-[#15467A] focus:outline-none focus:ring-2 focus:ring-[#15467A]/15 transition"
                  title="Pick 7th CPC Level from dropdown"
                >
                  <option value="">▼</option>
                  {PAY_LEVEL_OPTIONS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
              <datalist id="pay-level-options">
                {PAY_LEVEL_OPTIONS.map((lvl) => (
                  <option key={lvl} value={lvl} />
                ))}
              </datalist>
            </div>
          </div>

          {/* 9. Date of Appointment */}
          <div>
            <label htmlFor="emp-doa" className={labelBase}>
              9. Date of Appointment{' '}
              <span className="font-normal text-slate-500">(नियुक्ति की तारीख)</span>
            </label>
            <input
              id="emp-doa"
              type="date"
              value={employee.dateOfAppointment}
              onChange={(e) => onChange('dateOfAppointment', e.target.value)}
              className={`${inputBase} font-tabular`}
            />
          </div>

          {/* 10. P.F. Number */}
          <div>
            <label htmlFor="emp-pf" className={labelBase}>
              10. P.F. Number
            </label>
            <input
              id="emp-pf"
              type="text"
              inputMode="numeric"
              value={employee.pfNumber}
              onChange={(e) => onChange('pfNumber', e.target.value)}
              placeholder="Enter PF Number"
              autoComplete="off"
              className={`${inputBase} font-tabular`}
            />
          </div>

          {/* 11. Rule by which governed */}
          <div>
            <label htmlFor="emp-rule" className={labelBase}>
              11. Rule by which governed{' '}
              <span className="font-normal text-slate-500">(किस नियम से शासित)</span>
            </label>
            <input
              id="emp-rule"
              type="text"
              value={employee.ruleByWhichGoverned}
              onChange={(e) => onChange('ruleByWhichGoverned', e.target.value)}
              placeholder="Enter Rule"
              autoComplete="off"
              className={inputBase}
            />
          </div>
        </div>
      </div>
    </section>
  );
};
