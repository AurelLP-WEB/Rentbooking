import React from 'react';

export default function StatsCard({ title, value, icon }) {
  return (
    <div className="bg-white rounded-xl shadow p-4 flex items-center gap-4">
      <div className="text-3xl text-blue-600">{icon}</div>
      <div>
        <div className="text-lg font-semibold text-gray-800">{title}</div>
        <div className="text-2xl font-bold text-gray-900">{value}</div>
      </div>
    </div>
  );
} 