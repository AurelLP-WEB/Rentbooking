import React, { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { BarChart3, TrendingUp } from 'lucide-react';

function AdminCharts({ bokningar }) {
  // Chart data
  const chartData = useMemo(() => {
    const dataPerTjanst = {};
    bokningar.forEach(b => {
      const t = b.tjanst || 'Okänd tjänst';
      if (!dataPerTjanst[t]) {
        dataPerTjanst[t] = { tjanst: t, antal: 0, intakt: 0 };
      }
      dataPerTjanst[t].antal++;
      dataPerTjanst[t].intakt += Number(b.pris) || 0;
    });

    const statusData = {
      'Betald': bokningar.filter(b => b.betalningsstatus === 'Betald').length,
      'Ej betald': bokningar.filter(b => b.betalningsstatus === 'Ej betald').length,
      'Betala på plats': bokningar.filter(b => b.betalningsstatus === 'Betala på plats').length
    };

    return {
      tjanster: Object.values(dataPerTjanst),
      status: Object.entries(statusData).map(([status, antal]) => ({ status, antal }))
    };
  }, [bokningar]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
      {/* Tjänster Chart */}
      <div className="bg-white rounded-3xl shadow-xl p-6 border border-gray-100">
        <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center">
          <BarChart3 className="w-6 h-6 mr-3 text-blue-600" />
          Bokningar per tjänst
        </h3>
        {chartData.tjanster.length > 0 ? (
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData.tjanster}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis 
                  dataKey="tjanst" 
                  tick={{ fontSize: 12 }}
                  angle={-45}
                  textAnchor="end"
                  height={60}
                />
                <YAxis allowDecimals={false} />
                <Tooltip 
                  formatter={(value, name) => [value, name === 'antal' ? 'Antal bokningar' : 'Intäkt (kr)']}
                  labelStyle={{ color: '#374151' }}
                />
                <Bar dataKey="antal" fill="#3B82F6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-80 flex items-center justify-center text-gray-500">
            <div className="text-center">
              <BarChart3 className="w-16 h-16 mx-auto mb-4 opacity-50" />
              <p>Ingen data att visa än</p>
            </div>
          </div>
        )}
      </div>

      {/* Status Pie Chart */}
      <div className="bg-white rounded-3xl shadow-xl p-6 border border-gray-100">
        <h3 className="text-xl font-bold text-gray-900 mb-6 flex items-center">
          <TrendingUp className="w-6 h-6 mr-3 text-green-600" />
          Betalningsstatus
        </h3>
        {chartData.status.some(s => s.antal > 0) ? (
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData.status}
                  dataKey="antal"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  outerRadius={100}
                  label={({ status, antal, percent }) => 
                    `${status}: ${antal} (${(percent * 100).toFixed(0)}%)`
                  }
                >
                  {chartData.status.map((entry, index) => (
                    <Cell 
                      key={`cell-${index}`} 
                      fill={
                        entry.status === 'Betald' ? '#10B981' :
                        entry.status === 'Ej betald' ? '#EF4444' : '#F59E0B'
                      } 
                    />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-80 flex items-center justify-center text-gray-500">
            <div className="text-center">
              <TrendingUp className="w-16 h-16 mx-auto mb-4 opacity-50" />
              <p>Ingen data att visa än</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default AdminCharts; 