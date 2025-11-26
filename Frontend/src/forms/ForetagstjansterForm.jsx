import React, { useEffect, useState } from 'react';
import { db } from '../firebase';
import {
  collection,
  onSnapshot,
  addDoc,
  deleteDoc,
  doc,
  updateDoc,
  query,
  where,
  getDoc
} from 'firebase/firestore';
import { useAuth } from '../AuthProvider';
import { useToast } from '../context/ToastProvider';
import { Package, Plus, Trash2, Save, AlertCircle, CheckCircle, Euro, FileText, Tag, Settings, Edit3, Gift, Clock } from 'lucide-react';
import CalendarPicker from '../components/CalendarPicker';

const PREDEFINED_MAIN_SERVICES = [
  'Hemstädning', 'Kontorsstädning', 'Flyttstädning', 'Byggstädning',
  'Fönsterputs', 'Mattvätt', 'Trappstädning', 'Storstädning', 'Slutstädning'
];

const PRICE_UNITS = [
  { value: 'kr/timme', label: 'kr/timme' },
  { value: 'kr/rum', label: 'kr/rum' },
  { value: 'kr/kvm', label: 'kr/kvm' },
  { value: 'kr/objekt', label: 'kr/objekt' },
  { value: 'fast_pris', label: 'Fast pris' }
];

export default function ForetagstjansterForm({ initialDatum, onClose, isModalMode = false }) {
  const { user, userProfile } = useAuth();
  const toast = useToast();

  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [anstallda, setAnstallda] = useState([]);
  const [anstalldaLoading, setAnstalldaLoading] = useState(true);
  const [form, setForm] = useState({
    huvudtjanst: '',
    undertjanst: '',
    beskrivning: '',
    pris: '',
    enhet: 'kr/timme',
    estimertTid: '',
    erbjudande: false,
    aktiv: true,
    datum: initialDatum ? new Date(initialDatum) : null,
    tid: '',
    anstallda: [], // <-- NYTT
    inkluderarMoms: true // <-- NYTT: Standard är med moms
  });
  const [errors, setErrors] = useState({});

  // Hämta tjänster
  useEffect(() => {
    if (!userProfile?.foretag) return;
    setLoading(true);
    const q = query(
      collection(db, 'foretagTjanster'),
      where('foretagsNamn', '==', userProfile.foretag)
    );
    const unsub = onSnapshot(q, (snap) => {
      setServices(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    });
    return () => unsub();
  }, [userProfile?.foretag]);

  // Hämta företagets anställda
  useEffect(() => {
    async function fetchAnstallda() {
      if (!user) return;
      setAnstalldaLoading(true);
      try {
        const snap = await getDoc(doc(db, 'foretagsProfil', user.uid));
        const data = snap.data();
        setAnstallda(Array.isArray(data?.anstallda) ? data.anstallda : []);
      } catch (err) {
        setAnstallda([]);
      }
      setAnstalldaLoading(false);
    }
    fetchAnstallda();
  }, [user]);

  // Validering
  function validate() {
    const errs = {};
    if (!form.huvudtjanst) errs.huvudtjanst = 'Välj huvudtjänst';
    if (!form.undertjanst) errs.undertjanst = 'Ange undertjänst';
    if (!form.pris || isNaN(form.pris) || Number(form.pris) <= 0) errs.pris = 'Pris måste vara > 0';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  }

  // Spara/uppdatera tjänst
  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;
    try {
      const anstalldaValda = form.anstallda.map(idx => anstallda[idx]);
      if (editing) {
        await updateDoc(doc(db, 'foretagTjanster', editing), {
          ...form,
          anstallda: anstalldaValda,
          foretagsNamn: userProfile.foretag,
          foretagsID: user.uid, // Använd rätt fältnamn
          senastUppdaterad: new Date().toISOString()
        });
        toast.success('Tjänst uppdaterad!');
      } else {
        const tjänstData = {
          ...form,
          anstallda: anstalldaValda,
          foretagsNamn: userProfile.foretag,
          foretagsID: user.uid, // Använd rätt fältnamn
          skapadDatum: new Date().toISOString()
        };
        

        
        await addDoc(collection(db, 'foretagTjanster'), tjänstData);
        toast.success('Tjänst tillagd!');
      }
      setForm({
        huvudtjanst: '',
        undertjanst: '',
        beskrivning: '',
        pris: '',
        enhet: 'kr/timme',
        estimertTid: '',
        erbjudande: false,
        aktiv: true,
        datum: initialDatum ? new Date(initialDatum) : null,
        tid: '',
        anstallda: [],
        inkluderarMoms: true
      });
      setEditing(null);
      setErrors({});
      if (onClose) onClose();
    } catch (err) {
      toast.error('Fel vid sparande!');
    }
  }

  // Redigera tjänst
  function editService(service) {
    setForm({
      huvudtjanst: service.huvudtjanst,
      undertjanst: service.undertjanst,
      beskrivning: service.beskrivning || '',
      pris: service.pris,
      enhet: service.enhet || 'kr/timme',
      estimertTid: service.estimertTid || '',
      erbjudande: service.erbjudande || false,
      aktiv: service.aktiv !== false,
      datum: service.datum || null,
      tid: service.tid || '',
      anstallda: Array.isArray(service.anstallda) ? service.anstallda.map(a => anstallda.findIndex(x => x.namn === a.namn && x.beskrivning === a.beskrivning)) : [],
      inkluderarMoms: service.inkluderarMoms !== false // Standard true om inte explicit false
    });
    setEditing(service.id);
    setErrors({});
  }

  // Ta bort tjänst
  async function removeService(id) {
    if (!window.confirm('Ta bort tjänsten?')) return;
    try {
      await deleteDoc(doc(db, 'foretagTjanster', id));
      toast.success('Tjänst borttagen!');
    } catch {
      toast.error('Fel vid borttagning!');
    }
  }

  // Render
  return (
    <div className={`${isModalMode ? 'bg-white' : 'min-h-screen bg-gradient-to-br from-gray-50 to-gray-100'} ${isModalMode ? 'py-4' : 'py-8'}`}>
      <div className={`${isModalMode ? '' : 'container mx-auto'} ${isModalMode ? 'px-4' : 'px-4'} max-w-3xl`}>
        {!isModalMode && (
          <h1 className="text-3xl font-bold mb-6 flex items-center">
            <Package className="w-8 h-8 mr-3 text-blue-600" />
            Hantera tjänster
          </h1>
        )}

        {/* Formulär */}
        <form className="bg-white rounded-3xl shadow-lg p-8 mb-8" onSubmit={handleSubmit}>
          <h2 className="text-xl font-semibold mb-6 flex items-center">
            {editing ? (
              <>
                <Edit3 className="w-5 h-5 mr-2 text-green-600" />
                Redigera tjänst
              </>
            ) : (
              <>
                <Plus className="w-5 h-5 mr-2 text-blue-600" />
                Lägg till ny tjänst
              </>
            )}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block font-semibold mb-1">Huvudtjänst *</label>
              <select
                value={form.huvudtjanst}
                onChange={e => setForm(f => ({ ...f, huvudtjanst: e.target.value }))}
                className={`w-full p-3 border rounded-xl ${errors.huvudtjanst ? 'border-red-400' : 'border-gray-200'}`}
              >
                <option value="">Välj...</option>
                {PREDEFINED_MAIN_SERVICES.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
              {errors.huvudtjanst && <p className="text-red-600 text-sm">{errors.huvudtjanst}</p>}
            </div>
            <div>
              <label className="block font-semibold mb-1">Undertjänst *</label>
              <input
                value={form.undertjanst}
                onChange={e => setForm(f => ({ ...f, undertjanst: e.target.value }))}
                className={`w-full p-3 border rounded-xl ${errors.undertjanst ? 'border-red-400' : 'border-gray-200'}`}
                placeholder="T.ex. Grundstädning"
              />
              {errors.undertjanst && <p className="text-red-600 text-sm">{errors.undertjanst}</p>}
            </div>
            <div>
              <label className="block font-semibold mb-1">Pris (kr) *</label>
              <input
                type="number"
                value={form.pris}
                onChange={e => setForm(f => ({ ...f, pris: e.target.value }))}
                className={`w-full p-3 border rounded-xl ${errors.pris ? 'border-red-400' : 'border-gray-200'}`}
                placeholder="Pris"
              />
              {errors.pris && <p className="text-red-600 text-sm">{errors.pris}</p>}
              
              {/* Moms-alternativ */}
              <div className="mt-3 space-y-2">
                <label className="block text-sm font-medium text-gray-700">Pristyp</label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="momsAlternativ"
                      checked={form.inkluderarMoms}
                      onChange={() => setForm(f => ({ ...f, inkluderarMoms: true }))}
                      className="text-blue-600"
                    />
                    <span className="text-sm text-gray-700">Inklusive moms (25%)</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="momsAlternativ"
                      checked={!form.inkluderarMoms}
                      onChange={() => setForm(f => ({ ...f, inkluderarMoms: false }))}
                      className="text-blue-600"
                    />
                    <span className="text-sm text-gray-700">Exklusive moms</span>
                  </label>
                </div>
                {form.pris && (
                  <div className="text-xs text-gray-600 bg-gray-50 p-2 rounded-lg">
                    {form.inkluderarMoms ? (
                      <span>
                        Pris inkl. moms: <strong>{form.pris} kr</strong><br/>
                        Pris exkl. moms: <strong>{Math.round(parseFloat(form.pris || 0) / 1.25)} kr</strong><br/>
                        Moms (25%): <strong>{Math.round(parseFloat(form.pris || 0) - (parseFloat(form.pris || 0) / 1.25))} kr</strong>
                      </span>
                    ) : (
                      <span>
                        Pris exkl. moms: <strong>{form.pris} kr</strong><br/>
                        Moms (25%): <strong>{Math.round(parseFloat(form.pris || 0) * 0.25)} kr</strong><br/>
                        Pris inkl. moms: <strong>{Math.round(parseFloat(form.pris || 0) * 1.25)} kr</strong>
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">Enhet</label>
              <select
                value={form.enhet}
                onChange={e => setForm(f => ({ ...f, enhet: e.target.value }))}
                className="w-full p-3 border rounded-xl border-gray-200"
              >
                {PRICE_UNITS.map(u => <option key={u.value} value={u.value}>{u.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Estimerad tid (timmar)</label>
              <input
                type="number"
                value={form.estimertTid}
                onChange={e => setForm(f => ({ ...f, estimertTid: e.target.value }))}
                className="w-full p-3 border rounded-xl border-gray-200"
                placeholder="T.ex. 2.5"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Beskrivning</label>
              <textarea
                value={form.beskrivning}
                onChange={e => setForm(f => ({ ...f, beskrivning: e.target.value }))}
                className="w-full p-3 border rounded-xl border-gray-200"
                rows={2}
                maxLength={500}
                placeholder="Beskriv tjänsten"
              />
            </div>
            {/* Ny rad: Välj anställda */}
            <div className="md:col-span-2">
              <label className="block font-semibold mb-1">Välj anställda (valfritt)</label>
              {anstalldaLoading ? (
                <div className="text-gray-500">Laddar anställda...</div>
              ) : anstallda.length === 0 ? (
                <div className="text-gray-400">Inga anställda tillagda ännu.</div>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {anstallda.map((a, idx) => (
                    <label key={idx} className={`flex items-center gap-2 px-3 py-2 rounded-xl border cursor-pointer ${form.anstallda.includes(idx) ? 'bg-blue-100 border-blue-400' : 'bg-white border-gray-200'}`}>
                      <input
                        type="checkbox"
                        checked={form.anstallda.includes(idx)}
                        onChange={e => {
                          setForm(f => {
                            const selected = f.anstallda.includes(idx)
                              ? f.anstallda.filter(i => i !== idx)
                              : [...f.anstallda, idx];
                            return { ...f, anstallda: selected };
                          });
                        }}
                        className="accent-blue-600"
                      />
                      <img
                        src={a.bild || `https://ui-avatars.com/api/?name=${encodeURIComponent(a.namn)}`}
                        alt={a.namn}
                        className="w-8 h-8 rounded-full object-cover border"
                      />
                      <span className="font-medium">{a.namn}</span>
                      {a.beskrivning && <span className="text-xs text-gray-500 ml-2">{a.beskrivning}</span>}
                    </label>
                  ))}
                </div>
              )}
            </div>
            {/* Slut ny rad */}
          </div>
          <div className="flex items-center gap-6 mt-6">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.erbjudande}
                onChange={e => setForm(f => ({ ...f, erbjudande: e.target.checked }))}
              />
              <Gift className="w-4 h-4 text-green-600" />
              Erbjudande
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.aktiv}
                onChange={e => setForm(f => ({ ...f, aktiv: e.target.checked }))}
              />
              <CheckCircle className="w-4 h-4 text-blue-600" />
              Aktiv
            </label>
          </div>
          <div className="flex gap-4 mt-8">
            <button
              type="submit"
              className="px-6 py-3 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700 transition"
            >
              {editing ? 'Uppdatera' : 'Lägg till'}
            </button>
            {editing && (
              <button
                type="button"
                onClick={() => { setEditing(null); setForm({ huvudtjanst: '', undertjanst: '', beskrivning: '', pris: '', enhet: 'kr/timme', estimertTid: '', erbjudande: false, aktiv: true, datum: initialDatum ? new Date(initialDatum) : null, tid: '', anstallda: [], inkluderarMoms: true }); setErrors({}); }}
                className="px-6 py-3 bg-gray-400 text-white rounded-xl font-semibold hover:bg-gray-500 transition"
              >
                Avbryt
              </button>
            )}
          </div>
        </form>

        {/* Lista - dölj i modal-läge */}
        {!isModalMode && (
        <div className="bg-white rounded-3xl shadow-lg p-8">
          <h2 className="text-xl font-semibold mb-6 flex items-center">
            <Package className="w-5 h-5 mr-2 text-blue-600" />
            Registrerade tjänster ({services.length})
          </h2>
          {loading ? (
            <div className="text-center py-16">
              <div className="animate-spin w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full mx-auto mb-6"></div>
              <h3 className="text-xl font-medium text-gray-500 mb-3">Laddar tjänster...</h3>
            </div>
          ) : services.length === 0 ? (
            <div className="text-center py-16">
              <Package className="w-20 h-20 text-gray-300 mx-auto mb-6" />
              <h3 className="text-xl font-medium text-gray-500 mb-3">Inga tjänster registrerade ännu</h3>
              <p className="text-gray-400 mb-6">Lägg till din första tjänst för att komma igång</p>
            </div>
          ) : (
            <div className="space-y-6">
              {services.map(service => (
                <div key={service.id} className="border-2 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between">
                  <div>
                    <div className="flex items-center gap-3 mb-2">
                      <span className="font-bold text-lg text-blue-700">{service.huvudtjanst}</span>
                      {service.erbjudande && (
                        <span className="bg-green-100 text-green-800 text-xs px-2 py-1 rounded-full flex items-center">
                          <Gift className="w-3 h-3 mr-1" />
                          Erbjudande
                        </span>
                      )}
                      {!service.aktiv && (
                        <span className="bg-red-100 text-red-800 text-xs px-2 py-1 rounded-full">Inaktiv</span>
                      )}
                    </div>
                    <div className="text-gray-600">{service.undertjanst}</div>
                    {service.beskrivning && <div className="text-gray-500 text-sm mt-1">{service.beskrivning}</div>}
                    <div className="text-gray-500 text-sm mt-1">
                      {service.estimertTid && (
                        <>⏱ {service.estimertTid} tim</>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-4 mt-4 md:mt-0">
                    <div className="text-right">
                      <div className="text-blue-700 font-bold">{service.pris} {service.enhet}</div>
                      <div className="text-xs text-gray-500">
                        {service.inkluderarMoms !== false ? 'Inkl. moms' : 'Exkl. moms'}
                      </div>
                    </div>
                    <button onClick={() => editService(service)} className="text-blue-600 hover:underline">Redigera</button>
                    <button onClick={() => removeService(service.id)} className="text-red-600 hover:underline">Ta bort</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        )}
      </div>
    </div>
  );
}