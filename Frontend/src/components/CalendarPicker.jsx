import React from "react";
import DatePicker, { registerLocale } from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import sv from "date-fns/locale/sv";
import PropTypes from 'prop-types';
import { Calendar } from 'lucide-react';

// Registrera svensk locale säkert
try {
  registerLocale("sv", sv);
} catch (error) {
  // Fallback till engelsk locale om svenska inte fungerar
  registerLocale("sv", sv);
}

export default function CalendarPicker({ 
  date, 
  onChange, 
  className = "",
  label = "Välj datum",
  minDate = new Date(),
  maxDate = null,
  disabled = false,
  inline = false,
  showTimeSelect = false,
  timeFormat = "HH:mm",
  timeIntervals = 30,
  highlightDates = [],
  excludeDates = [],
  filterDate = null,
  required = false,
  error = null
}) {
  const formatDisplay = showTimeSelect ? "yyyy-MM-dd HH:mm" : "yyyy-MM-dd";

  return (
    <div className={`mb-4 ${className}`}>
      {label && (
        <label className="block text-sm font-medium text-gray-700 mb-2">
          <Calendar className="inline w-4 h-4 mr-1" />
          {label}
          {required && <span className="text-red-500 ml-1">*</span>}:
        </label>
      )}
      
      <div className="relative">
        <DatePicker
          selected={date}
          onChange={(date) => onChange(date)}
          dateFormat={formatDisplay}
          minDate={minDate}
          maxDate={maxDate}
          disabled={disabled}
          inline={inline}
          showTimeSelect={showTimeSelect}
          timeFormat={timeFormat}
          timeIntervals={timeIntervals}
          highlightDates={highlightDates}
          excludeDates={excludeDates}
          filterDate={filterDate}
          placeholderText="Välj ett datum"
          locale="sv"
          weekStartsOnMonday
          showWeekNumbers
          className={`w-full px-3 py-2 border rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 disabled:cursor-not-allowed transition-colors ${
            error ? 'border-red-500' : 'border-gray-300'
          }`}
          calendarClassName="shadow-lg border-gray-200"
          dayClassName={(date) => {
            const isToday = date.toDateString() === new Date().toDateString();
            const isWeekend = date.getDay() === 0 || date.getDay() === 6;
            
            return `hover:bg-blue-100 transition-colors ${
              isToday ? 'bg-blue-500 text-white font-bold' : ''
            } ${
              isWeekend ? 'text-gray-400' : ''
            }`;
          }}
          // Anpassade svenska översättningar
          monthsShown={1}
          showPopperArrow={false}
          popperPlacement="bottom-start"
          popperModifiers={[
            {
              name: 'offset',
              options: {
                offset: [0, 5],
              },
            },
          ]}
        />
        
        {/* Kalender-ikon i input-fältet */}
        {!inline && (
          <Calendar className="absolute right-2 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
        )}
      </div>
      
      {error && (
        <p className="mt-1 text-sm text-red-600">{error}</p>
      )}
      
      {date && !inline && (
        <p className="mt-2 text-sm text-gray-600">
          Vald datum: <span className="font-semibold">{date.toLocaleDateString('sv-SE')}</span>
        </p>
      )}
    </div>
  );
}

CalendarPicker.propTypes = {
  date: PropTypes.instanceOf(Date),
  onChange: PropTypes.func.isRequired,
  className: PropTypes.string,
  label: PropTypes.string,
  minDate: PropTypes.instanceOf(Date),
  maxDate: PropTypes.instanceOf(Date),
  disabled: PropTypes.bool,
  inline: PropTypes.bool,
  showTimeSelect: PropTypes.bool,
  timeFormat: PropTypes.string,
  timeIntervals: PropTypes.number,
  highlightDates: PropTypes.array,
  excludeDates: PropTypes.array,
  filterDate: PropTypes.func,
  required: PropTypes.bool,
  error: PropTypes.string
};
