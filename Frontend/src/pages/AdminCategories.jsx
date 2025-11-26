import React, { useEffect, useState } from 'react';
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp
} from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../AuthProvider';
import { useToast } from '../context/ToastProvider';
import { getStorage, ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';

export default function AdminCategories() {
  const { user, isAdmin } = useAuth();
  const toast = useToast();

  // Kategorier och laddning
  const [kategorier, setKategorier] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Formulärstate
  const [form, setForm] = useState({ namn: '', beskrivning: '', sortIndex: '', bildUrl: '' });
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);

  // Hämta kategorier
  useEffect(() => {
    setLoading(true);
    const q = query(collection(db, 'kategorier'));
    const unsub = onSnapshot(q, (snap) => {
      // Hämta alla kategorier, även de utan sortIndex
      let list = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      // Sortera: först de med sortIndex (asc), sedan de utan sortIndex
      list = list.sort((a, b) => {
        if (a.sortIndex == null && b.sortIndex == null) return 0;
        if (a.sortIndex == null) return 1;
        if (b.sortIndex == null) return -1;
        return a.sortIndex - b.sortIndex;
      });
      setKategorier(list);
      setLoading(false);
    }, err => {
      setError('Kunde inte ladda kategorier');
      setLoading(false);
    });
    return () => unsub();
  }, []);

  // Formulärhantering
  const handleChange = e => {
    const { name, value } = e.target;
    setForm(f => ({ ...f, [name]: value }));
  };

  // Hantera bildval
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    
    if (!file) {
      setImageFile(null);
      setImagePreview(null);
      return;
    }

    // Validera filtyp
    if (!file.type.startsWith('image/')) {
      toast.error('Endast bildfiler tillåtna (.jpg, .png, .gif, .webp)');
      return;
    }

    // Validera filstorlek (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Bilden får max vara 5MB');
      return;
    }

    setImageFile(file);
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setImagePreview(reader.result);
      reader.readAsDataURL(file);
    } else {
      setImagePreview(null);
    }
  };

  const resetForm = () => {
    setForm({ namn: '', beskrivning: '', sortIndex: '', bildUrl: '' });
    setEditingId(null);
    setImageFile(null);
    setImagePreview(null);
  };

  // Lägg till/uppdatera kategori
  const handleSubmit = async e => {
    e.preventDefault();
    if (!form.namn.trim()) return toast.error('Ange ett kategorinamn');
    try {
      let bildUrl = form.bildUrl || '';
      if (imageFile) {
        // Ta bort gammal bild först om det är en uppdatering
        if (editingId && form.bildUrl) {
          await deleteOldFile(form.bildUrl);
        }

        const storage = getStorage();
        // Använd användar-UID för säkerhet - nu safe även för admin
        const storageRef = ref(storage, `kategori_bilder/${user.uid}_${Date.now()}_${imageFile.name}`);
        await uploadBytes(storageRef, imageFile);
        bildUrl = await getDownloadURL(storageRef);
      }
      if (editingId) {
        await updateDoc(doc(db, 'kategorier', editingId), {
          namn: form.namn.trim(),
          beskrivning: form.beskrivning.trim() || null,
          sortIndex: form.sortIndex ? Number(form.sortIndex) : 0,
          bildUrl: bildUrl || null,
          uppdaterad: serverTimestamp(),
        });
        toast.success('Kategori uppdaterad!');
      } else {
        // Hitta högsta sortIndex
        const maxSort = kategorier.length > 0 ? Math.max(...kategorier.map(k => k.sortIndex || 0)) : 0;
        await addDoc(collection(db, 'kategorier'), {
          namn: form.namn.trim(),
          beskrivning: form.beskrivning.trim() || null,
          sortIndex: form.sortIndex ? Number(form.sortIndex) : maxSort + 1,
          bildUrl: bildUrl || null,
          skapad: serverTimestamp(),
          skapadAv: user.email,
          aktiv: true
        });
        toast.success('Kategori tillagd!');
      }
      resetForm();
    } catch (err) {
      toast.error('Kunde inte spara kategori');
    }
  };

  // Redigera kategori
  const startEdit = kat => {
    setForm({
      namn: kat.namn || '',
      beskrivning: kat.beskrivning || '',
      sortIndex: kat.sortIndex?.toString() || '',
      bildUrl: kat.bildUrl || ''
    });
    setEditingId(kat.id);
    setImageFile(null);
    setImagePreview(kat.bildUrl || null);
  };

  // Ta bort gammal fil från Storage
  const deleteOldFile = async (fileUrl) => {
    if (!fileUrl || !fileUrl.includes('firebase')) return;
    
    try {
      const storage = getStorage();
      const fileRef = ref(storage, fileUrl);
      await deleteObject(fileRef);
      console.log('🗑️ Old file deleted:', fileUrl);
    } catch (error) {
      // Ignorera fel om filen redan är borttagen eller inte existerar
      if (error.code !== 'storage/object-not-found') {
        console.warn('⚠️ Could not delete old file:', error);
      }
    }
  };

  // Ta bort kategori
  const handleDelete = async id => {
    if (!window.confirm('Radera denna kategori?')) return;
    try {
      // Hitta kategorin för att få bild-URL:en
      const kategoriToDelete = kategorier.find(k => k.id === id);
      
      // Ta bort bild från Storage om den finns
      if (kategoriToDelete?.bildUrl) {
        await deleteOldFile(kategoriToDelete.bildUrl);
      }

      await deleteDoc(doc(db, 'kategorier', id));
      toast.success('Kategori raderad!');
      if (editingId === id) resetForm();
    } catch {
      toast.error('Kunde inte radera kategori');
    }
  };

  // Filtrera kategorier
  const visadeKategorier = kategorier.filter(k =>
    k.namn?.toLowerCase().includes(search.toLowerCase()) ||
    k.beskrivning?.toLowerCase().includes(search.toLowerCase())
  );

  if (!user || !isAdmin) return <div>Åtkomst nekad</div>;

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-2xl mx-auto bg-white rounded-xl shadow p-6">
        <h2 className="text-2xl font-bold mb-4">Kategorier</h2>
        <input
          className="mb-4 w-full border rounded px-3 py-2"
          placeholder="Sök kategori..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <form onSubmit={handleSubmit} className="mb-6 space-y-2">
          {/* Bilduppladdning */}
          <div className="flex items-center gap-4 mb-2">
            {imagePreview && (
              <img src={imagePreview} alt="Förhandsvisning" className="w-16 h-16 object-cover rounded border" />
            )}
            <input
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              className="block"
            />
          </div>
          <input
            className="w-full border rounded px-3 py-2"
            name="namn"
            placeholder="Kategorinamn *"
            value={form.namn}
            onChange={handleChange}
            autoComplete="off"
          />
          <input
            className="w-full border rounded px-3 py-2"
            name="sortIndex"
            placeholder="Sorteringsordning (valfritt)"
            value={form.sortIndex}
            onChange={handleChange}
            type="number"
            min="0"
          />
          <textarea
            className="w-full border rounded px-3 py-2"
            name="beskrivning"
            placeholder="Beskrivning (valfritt)"
            value={form.beskrivning}
            onChange={handleChange}
            rows={2}
          />
          <div className="flex gap-2">
            <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded">
              {editingId ? 'Spara ändringar' : 'Lägg till kategori'}
            </button>
            {editingId && (
              <button type="button" onClick={resetForm} className="bg-gray-300 px-4 py-2 rounded">
                Avbryt
              </button>
            )}
          </div>
        </form>
        {loading ? (
          <div>Laddar...</div>
        ) : error ? (
          <div className="text-red-600">{error}</div>
        ) : visadeKategorier.length === 0 ? (
          <div>Inga kategorier</div>
        ) : (
          <ul className="divide-y">
            {visadeKategorier.map(kat => (
              <li key={kat.id} className="py-2 flex justify-between items-center">
                <div className="flex items-center gap-3">
                  {kat.bildUrl && (
                    <img src={kat.bildUrl} alt="Kategori" className="w-12 h-12 object-cover rounded border" />
                  )}
                  <div>
                    <div className="font-semibold">{kat.namn}</div>
                    {kat.beskrivning && <div className="text-sm text-gray-600">{kat.beskrivning}</div>}
                    <div className="text-xs text-gray-400">Sort: {kat.sortIndex}</div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => startEdit(kat)} className="text-blue-600">Redigera</button>
                  <button onClick={() => handleDelete(kat.id)} className="text-red-600">Radera</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}