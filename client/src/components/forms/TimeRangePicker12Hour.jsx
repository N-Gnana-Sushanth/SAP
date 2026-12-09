import React, { useMemo } from 'react';
import TimePicker12Hour, { parse12HourTime, timeToMinutes } from './TimePicker12Hour';
import { AlertCircle } from 'lucide-react';

export default function TimeRangePicker12Hour({
  startTime = '10:00 AM',
  endTime = '11:00 AM',
  onChange, // ({ startTime, endTime, isValid, formattedRange }) => ...
  onStartTimeChange,
  onEndTimeChange,
  fromLabel = 'From Time *',
  toLabel = 'To Time *',
  className = '',
  disabled = false
}) {
  const startParsed = useMemo(() => parse12HourTime(startTime), [startTime]);
  const endParsed = useMemo(() => parse12HourTime(endTime), [endTime]);

  const startMinutes = useMemo(
    () => timeToMinutes(startParsed.hour, startParsed.minute, startParsed.period),
    [startParsed]
  );
  const endMinutes = useMemo(
    () => timeToMinutes(endParsed.hour, endParsed.minute, endParsed.period),
    [endParsed]
  );

  const isEndTimeLater = endMinutes > startMinutes;

  const handleStartChange = (newStart) => {
    if (onStartTimeChange) onStartTimeChange(newStart);
    if (onChange) {
      const pStart = parse12HourTime(newStart);
      const sMin = timeToMinutes(pStart.hour, pStart.minute, pStart.period);
      const isValid = endMinutes > sMin;
      onChange({
        startTime: newStart,
        endTime,
        isValid,
        formattedRange: `${newStart} - ${endTime}`
      });
    }
  };

  const handleEndChange = (newEnd) => {
    if (onEndTimeChange) onEndTimeChange(newEnd);
    if (onChange) {
      const pEnd = parse12HourTime(newEnd);
      const eMin = timeToMinutes(pEnd.hour, pEnd.minute, pEnd.period);
      const isValid = eMin > startMinutes;
      onChange({
        startTime,
        endTime: newEnd,
        isValid,
        formattedRange: `${startTime} - ${newEnd}`
      });
    }
  };

  return (
    <div className={`space-y-1.5 ${className}`}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* From Time Picker */}
        <div>
          <TimePicker12Hour
            label={fromLabel}
            value={startTime}
            onChange={handleStartChange}
            disabled={disabled}
            isInvalid={!isEndTimeLater}
          />
        </div>

        {/* To Time Picker */}
        <div>
          <TimePicker12Hour
            label={toLabel}
            value={endTime}
            onChange={handleEndChange}
            disabled={disabled}
            isInvalid={!isEndTimeLater}
          />
        </div>
      </div>

      {/* Validation Message if End Time is not later than Start Time */}
      {!isEndTimeLater && (
        <div className="flex items-center space-x-1.5 text-xs text-red-600 bg-red-50 p-2 rounded-lg border border-red-200">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 text-red-500" />
          <span>End time must be later than start time.</span>
        </div>
      )}
    </div>
  );
}
