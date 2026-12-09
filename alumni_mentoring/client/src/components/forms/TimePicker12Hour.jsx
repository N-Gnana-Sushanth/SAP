import React, { useId } from 'react';
import { Clock } from 'lucide-react';

const HOURS = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];
const MINUTES = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

export function parse12HourTime(timeStr = '') {
  if (!timeStr || typeof timeStr !== 'string') {
    return { hour: '10', minute: '00', period: 'AM' };
  }
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) {
    return { hour: '10', minute: '00', period: 'AM' };
  }
  let [_, h, m, p] = match;
  h = String(parseInt(h, 10)).padStart(2, '0');
  p = p.toUpperCase();
  return { hour: h, minute: m, period: p };
}

export function timeToMinutes(hour, minute, period) {
  let h = parseInt(hour, 10);
  const m = parseInt(minute, 10);
  if (h === 12) {
    h = period === 'AM' ? 0 : 12;
  } else if (period === 'PM') {
    h += 12;
  }
  return h * 60 + m;
}

export default function TimePicker12Hour({
  value = '10:00 AM',
  onChange,
  label = '',
  disabled = false,
  className = '',
  isInvalid = false
}) {
  const generatedId = useId();
  const { hour, minute, period } = parse12HourTime(value);

  const handleHourChange = (e) => {
    const newHour = e.target.value;
    onChange(`${newHour}:${minute} ${period}`);
  };

  const handleMinuteChange = (e) => {
    const newMinute = e.target.value;
    onChange(`${hour}:${newMinute} ${period}`);
  };

  const handlePeriodChange = (e) => {
    const newPeriod = e.target.value;
    onChange(`${hour}:${minute} ${newPeriod}`);
  };

  return (
    <div className={`space-y-1 ${className}`}>
      {label && (
        <label htmlFor={generatedId} className="block text-xs font-semibold text-charcoal">
          {label}
        </label>
      )}

      <div
        className={`flex items-center space-x-1 p-1 bg-platinum-100 rounded-lg border transition ${
          isInvalid
            ? 'border-red-400 ring-1 ring-red-400 bg-red-50/30'
            : 'border-platinum-300 focus-within:border-mocha-500'
        }`}
      >
        <Clock className="w-3.5 h-3.5 text-mocha-600 ml-1.5 shrink-0" />

        {/* Hour Dropdown */}
        <select
          id={generatedId}
          disabled={disabled}
          value={hour}
          onChange={handleHourChange}
          className="bg-transparent text-xs font-semibold text-charcoal py-1.5 px-1 rounded focus:outline-none focus:bg-white"
        >
          {HOURS.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>

        <span className="text-mutedGrey font-bold text-xs">:</span>

        {/* Minute Dropdown */}
        <select
          disabled={disabled}
          value={minute}
          onChange={handleMinuteChange}
          className="bg-transparent text-xs font-semibold text-charcoal py-1.5 px-1 rounded focus:outline-none focus:bg-white"
        >
          {MINUTES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        {/* AM / PM Toggle Dropdown */}
        <select
          disabled={disabled}
          value={period}
          onChange={handlePeriodChange}
          className="bg-mocha-100 text-mocha-900 font-bold text-[11px] py-1 px-1.5 rounded focus:outline-none border border-mocha-200"
        >
          <option value="AM">AM</option>
          <option value="PM">PM</option>
        </select>
      </div>
    </div>
  );
}
