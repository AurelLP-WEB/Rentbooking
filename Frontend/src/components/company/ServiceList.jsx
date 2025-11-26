import React, { useState } from 'react';
import { Plus, Edit2, Trash2 } from 'lucide-react';

export default function ServiceList({ services = [], loading = false, onAddService, onEditService, onDeleteService }) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newService, setNewService] = useState({ titel: '', pris: '', beskrivning: '', kategori: '' });

  const handleAddService = () => {
    if (newService.titel && newService.pris) {
      onAddService && onAddService(newService);
      setNewService({ titel: '', pris: '', beskrivning: '', kategori: '' });
      setShowAddForm(false);
    }
  };

  return (
    <div className="bg-white rounded-xl shadow p-4 min-h-[200px]">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-semibold">Tjänster</h2>
        {/* <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="flex items-center gap-2 px-3 py-1 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
        >
          <Plus className="w-4 h-4" />
          Lägg till
        </button> */}
      </div>

      {/* {showAddForm && (
        <div className="mb-4 p-3 border border-gray-200 rounded-lg bg-gray-50">
          <div className="space-y-2">
            <input
              type="text"
              placeholder="Tjänstens namn"
              value={newService.titel}
              onChange={(e) => setNewService(prev => ({ ...prev, titel: e.target.value }))}
              className="w-full p-2 border border-gray-300 rounded text-sm"
            />
            <input
              type="number"
              placeholder="Pris (kr)"
              value={newService.pris}
              onChange={(e) => setNewService(prev => ({ ...prev, pris: e.target.value }))}
              className="w-full p-2 border border-gray-300 rounded text-sm"
            />
            <input
              type="text"
              placeholder="Kategori"
              value={newService.kategori}
              onChange={(e) => setNewService(prev => ({ ...prev, kategori: e.target.value }))}
              className="w-full p-2 border border-gray-300 rounded text-sm"
            />
            <textarea
              placeholder="Beskrivning"
              value={newService.beskrivning}
              onChange={(e) => setNewService(prev => ({ ...prev, beskrivning: e.target.value }))}
              className="w-full p-2 border border-gray-300 rounded text-sm h-16"
            />
            <div className="flex gap-2">
              <button
                onClick={handleAddService}
                className="px-3 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700"
              >
                Spara
              </button>
              <button
                onClick={() => setShowAddForm(false)}
                className="px-3 py-1 bg-gray-500 text-white rounded text-sm hover:bg-gray-600"
              >
                Avbryt
              </button>
            </div>
          </div>
        </div>
      )} */}

      {loading ? (
        <div className="text-gray-500">Laddar tjänster...</div>
      ) : services.length === 0 ? (
        <div className="text-gray-500">Inga tjänster ännu.</div>
      ) : (
        <ul className="space-y-2">
          {services.map(service => (
            <li key={service.id} className="p-3 border border-gray-200 rounded-lg flex justify-between items-start">
              <div className="flex-1">
                <h3 className="font-semibold text-gray-800">{service.titel}</h3>
                <p className="text-sm text-gray-600">{service.beskrivning}</p>
                <div className="flex gap-4 mt-1">
                  <span className="text-sm font-medium text-green-600">{service.pris} kr</span>
                  {service.kategori && <span className="text-xs text-gray-500">{service.kategori}</span>}
                </div>
              </div>
              <div className="flex gap-1 ml-2">
                <button
                  onClick={() => onEditService && onEditService(service)}
                  className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onDeleteService && onDeleteService(service.id)}
                  className="p-1 text-red-600 hover:bg-red-50 rounded"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
} 