import React, { useState, useRef, useEffect } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const DAY_NAMES = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export default function CalendarDatePicker({
  value = '',
  onChange,
  placeholder = 'Select date (YYYY-MM-DD)',
  minDate = '',
  maxDate = '',
  required = false,
  disabled = false,
  label = '',
  className = '',
  id
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);

  // Parse current value or default to current date
  const parseDate = (str) => {
    if (!str) return null;
    const parts = str.split('-');
    if (parts.length === 3) {
      const y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      const d = parseInt(parts[2], 10);
      const dt = new Date(y, m, d);
      return isNaN(dt.getTime()) ? null : dt;
    }
    return null;
  };

  const selectedDate = parseDate(value);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [viewYear, setViewYear] = useState(() => selectedDate ? selectedDate.getFullYear() : today.getFullYear());
  const [viewMonth, setViewMonth] = useState(() => selectedDate ? selectedDate.getMonth() : today.getMonth());

  // Update view month/year when value changes externally
  useEffect(() => {
    if (selectedDate) {
      setViewYear(selectedDate.getFullYear());
      setViewMonth(selectedDate.getMonth());
    }
  }, [value]);

  // Click outside to close popover
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const formatDateStr = (year, month, day) => {
    const mm = String(month + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    return `${year}-${mm}-${dd}`;
  };

  const handleSelectDay = (day) => {
    const dateStr = formatDateStr(viewYear, viewMonth, day);
    onChange(dateStr);
    setIsOpen(false);
  };

  const handleSelectToday = () => {
    const dateStr = formatDateStr(today.getFullYear(), today.getMonth(), today.getDate());
    onChange(dateStr);
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setIsOpen(false);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange('');
  };

  // Generate days in calendar month
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

  const minD = minDate ? parseDate(minDate) : null;
  const maxD = maxDate ? parseDate(maxDate) : null;

  const isDayDisabled = (day) => {
    const current = new Date(viewYear, viewMonth, day);
    current.setHours(0, 0, 0, 0);
    if (minD && current < minD) return true;
    if (maxD && current > maxD) return true;
    return false;
  };

  const isDaySelected = (day) => {
    if (!selectedDate) return false;
    return (
      selectedDate.getFullYear() === viewYear &&
      selectedDate.getMonth() === viewMonth &&
      selectedDate.getDate() === day
    );
  };

  const isDayToday = (day) => {
    return (
      today.getFullYear() === viewYear &&
      today.getMonth() === viewMonth &&
      today.getDate() === day
    );
  };

  // Human readable format: e.g. "25 Nov 2026"
  const formattedDisplay = selectedDate
    ? selectedDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    : '';

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      {label && (
        <label htmlFor={id} className="block text-xs font-semibold text-charcoal mb-1">
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}

      <div
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className={`w-full text-xs p-2.5 bg-platinum-100 rounded-lg border flex items-center justify-between cursor-pointer transition select-none ${
          disabled
            ? 'opacity-50 cursor-not-allowed bg-platinum-200 border-platinum-300'
            : isOpen
            ? 'border-mocha-500 ring-1 ring-mocha-500 bg-white'
            : 'border-platinum-300 hover:border-mocha-400 bg-platinum-100'
        }`}
      >
        <div className="flex items-center space-x-2 truncate">
          <CalendarIcon className="w-3.5 h-3.5 text-mocha-600 shrink-0" />
          {value ? (
            <span className="font-medium text-charcoal">
              {formattedDisplay} <span className="text-mutedGrey font-mono text-[10px]">({value})</span>
            </span>
          ) : (
            <span className="text-mutedGrey">{placeholder}</span>
          )}
        </div>

        <div className="flex items-center space-x-1 shrink-0">
          {value && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              className="p-0.5 text-mutedGrey hover:text-charcoal hover:bg-platinum-200 rounded transition"
              title="Clear date"
            >
              <X className="w-3 h-3" />
            </button>
          )}
          <span className="text-[10px] bg-platinum-200 text-charcoal font-semibold px-1.5 py-0.5 rounded">
            Pick
          </span>
        </div>
      </div>

      {/* Hidden input for native form validation if required */}
      <input
        type="hidden"
        id={id}
        required={required}
        value={value}
      />

      {/* Interactive Calendar Popover */}
      {isOpen && (
        <div className="absolute left-0 mt-1 z-50 bg-white border border-platinum-300 rounded-xl shadow-xl p-3 w-72 text-charcoal">
          {/* Calendar Header with Month/Year Navigation */}
          <div className="flex items-center justify-between mb-2">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1 hover:bg-platinum-100 rounded-lg text-charcoal transition"
              title="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="font-bold text-xs text-charcoal flex items-center space-x-1">
              <span>{MONTH_NAMES[viewMonth]}</span>
              <span className="font-mono text-mocha-700">{viewYear}</span>
            </div>

            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1 hover:bg-platinum-100 rounded-lg text-charcoal transition"
              title="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Days of Week Header */}
          <div className="grid grid-cols-7 gap-1 text-center mb-1">
            {DAY_NAMES.map((d, idx) => (
              <span key={idx} className="text-[10px] font-bold text-mutedGrey py-0.5">
                {d}
              </span>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {/* Leading days from previous month */}
            {Array.from({ length: firstDayOfWeek }).map((_, idx) => {
              const prevDay = prevMonthDays - firstDayOfWeek + idx + 1;
              return (
                <span
                  key={`prev-${idx}`}
                  className="text-[10px] text-platinum-300 py-1.5 cursor-not-allowed select-none"
                >
                  {prevDay}
                </span>
              );
            })}

            {/* Days in current month */}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const disabled = isDayDisabled(day);
              const selected = isDaySelected(day);
              const isToday = isDayToday(day);

              return (
                <button
                  key={`day-${day}`}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleSelectDay(day)}
                  className={`text-xs py-1.5 rounded-lg font-medium transition ${
                    selected
                      ? 'bg-mocha-500 text-white font-bold shadow-xs'
                      : isToday
                      ? 'border border-mocha-400 bg-lavender-50 text-mocha-900 font-bold'
                      : disabled
                      ? 'text-platinum-300 cursor-not-allowed'
                      : 'hover:bg-lavender-100 hover:text-mocha-900 text-charcoal'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          {/* Calendar Footer Actions */}
          <div className="flex items-center justify-between pt-2.5 mt-2 border-t border-platinum-200 text-[11px]">
            <button
              type="button"
              onClick={handleSelectToday}
              className="text-mocha-600 hover:text-mocha-800 font-semibold"
            >
              Today
            </button>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-mutedGrey hover:text-charcoal font-medium"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
