import React, { useMemo } from 'react';
import { 
  Calendar,
  DollarSign,
  Users,
  Star,
  TrendingUp,
  BarChart3,
  Clock,
  AlertCircle
} from 'lucide-react';

// StatCard komponent
function StatCard({ icon: Icon, title, value, color, bgColor }) {
  return (
    <div className={`${bgColor} p-6 rounded-2xl border-2 border-opacity-20 hover:shadow-lg transition-all duration-200`}>
      <div className="flex items-center justify-between mb-4">
        <div className={`w-12 h-12 ${color.replace('text-', 'bg-').replace('-600', '-100')} rounded-xl flex items-center justify-center`}>
          <Icon className={`w-6 h-6 ${color}`} />
        </div>
        <div className="text-right">
          <div className={`text-3xl font-bold ${color}`}>
            {typeof value === 'number' && value > 999999 
              ? `${(value / 1000000).toFixed(1)}M` 
              : typeof value === 'number' && value > 999 
              ? `${(value / 1000).toFixed(1)}k` 
              : value}
          </div>
          <div className={`text-sm font-medium ${color.replace('-600', '-500')}`}>
            {title}
          </div>
        </div>
      </div>
    </div>
  );
}

// Huvud AdminStats komponent
function AdminStats({ bokningar, tjanster, recensioner }) {
  // Statistics calculations
  const statistics = useMemo(() => {
    const nyaBokningar = bokningar.filter(b => !b.hanterad);
    const totalIntakt = bokningar
      .filter(b => b.betalningsstatus === 'Betald')
      .reduce((sum, b) => sum + (Number(b.pris) || 0), 0);
    const unikaKunder = new Set(bokningar.map(b => b.kundEmail)).size;
    const genomsnittBetyg = recensioner.length
      ? (recensioner.reduce((sum, r) => sum + (r.stjärnor || 0), 0) / recensioner.length).toFixed(1)
      : 0;

    return {
      totalBokningar: bokningar.length,
      nyaBokningar: nyaBokningar.length,
      totalIntakt,
      unikaKunder,
      genomsnittBetyg,
      totalTjanster: tjanster.length,
      totalRecensioner: recensioner.length
    };
  }, [bokningar, tjanster, recensioner]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      <StatCard
        icon={Calendar}
        title="Totala bokningar"
        value={statistics.totalBokningar}
        color="text-blue-600"
        bgColor="bg-blue-50"
      />
      <StatCard
        icon={DollarSign}
        title={`Intäkt (${statistics.totalIntakt.toLocaleString()} kr)`}
        value={statistics.totalIntakt}
        color="text-green-600"
        bgColor="bg-green-50"
      />
      <StatCard
        icon={Users}
        title="Unika kunder"
        value={statistics.unikaKunder}
        color="text-purple-600"
        bgColor="bg-purple-50"
      />
      <StatCard
        icon={Star}
        title={`Snittbetyg (${statistics.genomsnittBetyg})`}
        value={`${statistics.genomsnittBetyg}/5`}
        color="text-yellow-600"
        bgColor="bg-yellow-50"
      />
    </div>
  );
}

// System Dashboard Stats komponent
function SystemDashboard({ systemConfig, collectionStats, healthStatus }) {
  if (!systemConfig) return null;

  return (
    <div className="bg-white rounded-3xl shadow-xl p-8 border border-gray-100 mb-8">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-gray-900 flex items-center">
          <BarChart3 className="w-7 h-7 mr-3 text-blue-600" />
          System Dashboard
        </h2>
        <div className="flex items-center space-x-2">
          <span className={`px-3 py-1 rounded-full text-xs font-medium ${
            healthStatus?.overall === 'healthy' 
              ? 'bg-green-100 text-green-800' 
              : 'bg-red-100 text-red-800'
          }`}>
            {healthStatus?.overall === 'healthy' ? 'System OK' : 'System Error'}
          </span>
        </div>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatCard
          icon={BarChart3}
          title="System Version"
          value={systemConfig.version || 'N/A'}
          color="text-blue-600"
          bgColor="bg-blue-50"
        />
        <StatCard
          icon={TrendingUp}
          title="Collection Stats"
          value={collectionStats ? Object.values(collectionStats).reduce((a, b) => a + b, 0) : 0}
          color="text-green-600"
          bgColor="bg-green-50"
        />
        <StatCard
          icon={Clock}
          title="Last Seed"
          value={systemConfig.lastSeed ? 'Completed' : 'Never'}
          color="text-purple-600"
          bgColor="bg-purple-50"
        />
        <StatCard
          icon={AlertCircle}
          title="Maintenance"
          value={systemConfig.maintenance?.mode ? 'Active' : 'Inactive'}
          color={systemConfig.maintenance?.mode ? "text-red-600" : "text-green-600"}
          bgColor={systemConfig.maintenance?.mode ? "bg-red-50" : "bg-green-50"}
        />
      </div>
      
      {collectionStats && (
        <div className="bg-gray-50 rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Collection Statistics</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {Object.entries(collectionStats).map(([collection, count]) => (
              <div key={collection} className="text-center">
                <div className="text-2xl font-bold text-blue-600">{count}</div>
                <div className="text-sm text-gray-600 capitalize">{collection}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export { AdminStats, SystemDashboard, StatCard };
export default AdminStats; 