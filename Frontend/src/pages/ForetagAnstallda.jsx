import React, { useState, useEffect } from 'react';
import { useAuth } from '../AuthProvider';
import { db } from '../firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { getStorage, ref as storageRef, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { useToast } from '../context/ToastProvider';

export default function ForetagAnstallda() {
  const { user } = useAuth();
  const toast = useToast();
  const [anstallda, setAnstallda] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newImage, setNewImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [saving, setSaving] = useState(false);

  // Ladda anställda från foretagsProfil
  useEffect(() => {
    if (!user) return;
    setLoading(true);
    getDoc(doc(db, 'foretagsProfil', user.uid)).then(snap => {
      const data = snap.data();
      setAnstallda(Array.isArray(data?.anstallda) ? data.anstallda : []);
      setLoading(false);
    });
  }, [user]);

  // Hantera bildval
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Endast bildfiler tillåtna');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Bilden får max vara 5MB');
      return;
    }
    setNewImage(file);
    const reader = new FileReader();
    reader.onload = (e) => setImagePreview(e.target.result);
    reader.readAsDataURL(file);
  };

  // Lägg till anställd
  const handleAdd = async () => {
    if (!newName.trim()) {
      toast.error('Namn är obligatoriskt');
      return;
    }
    setSaving(true);
    let imageUrl = '';
    if (newImage) {
      const storage = getStorage();
      const fileRef = storageRef(storage, `anstallda/${user.uid}_${Date.now()}`);
      const snapshot = await uploadBytes(fileRef, newImage);
      imageUrl = await getDownloadURL(snapshot.ref);
    }
    const ny = { namn: newName, beskrivning: newDesc, bild: imageUrl };
    const nyaAnstallda = [...anstallda, ny];
    await setDoc(doc(db, 'foretagsProfil', user.uid), { anstallda: nyaAnstallda }, { merge: true });
    setAnstallda(nyaAnstallda);
    setNewName('');
    setNewDesc('');
    setNewImage(null);
    setImagePreview(null);
    setSaving(false);
    toast.success('Anställd tillagd!');
  };

  // Ta bort gammal fil från Storage
  const deleteOldFile = async (fileUrl) => {
    if (!fileUrl || !fileUrl.includes('firebase')) return;
    
    try {
      const fileRef = storageRef(getStorage(), fileUrl);
      await deleteObject(fileRef);
      console.log('🗑️ Old file deleted:', fileUrl);
    } catch (error) {
      // Ignorera fel om filen redan är borttagen eller inte existerar
      if (error.code !== 'storage/object-not-found') {
        console.warn('⚠️ Could not delete old file:', error);
      }
    }
  };

  // Ta bort anställd
  const handleRemove = async (idx) => {
    const anstallToRemove = anstallda[idx];
    
    // Ta bort bild från Storage om den finns
    if (anstallToRemove?.bild) {
      await deleteOldFile(anstallToRemove.bild);
    }

    const nya = anstallda.filter((_, i) => i !== idx);
    await setDoc(doc(db, 'foretagsProfil', user.uid), { anstallda: nya }, { merge: true });
    setAnstallda(nya);
    toast.success('Anställd borttagen');
  };

  return (
    <div className="max-w-2xl mx-auto py-8">
      <h1 className="text-2xl font-bold mb-4">Anställda</h1>
      <p className="mb-6 text-gray-600">Lägg till, redigera eller ta bort dina anställda. Dessa visas för kunder i din företagsprofil.</p>
      {loading ? <div>Laddar...</div> : (
        <>
          <ul className="mb-8 space-y-4">
            {anstallda.length === 0 && <li className="text-gray-400">Inga anställda tillagda ännu.</li>}
            {anstallda.map((a, idx) => (
              <li key={idx} className="flex items-center gap-4 bg-white rounded shadow p-3">
                <img src={a.bild || 'https://ui-avatars.com/api/?name=' + encodeURIComponent(a.namn)} alt={a.namn} className="w-14 h-14 rounded-full object-cover border-2 border-gray-200" />
                <div className="flex-1">
                  <div className="font-semibold">{a.namn}</div>
                  <div className="text-sm text-gray-500">{a.beskrivning}</div>
                </div>
                <button onClick={() => handleRemove(idx)} className="text-red-500 hover:underline">Ta bort</button>
              </li>
            ))}
          </ul>
          <div className="bg-white rounded shadow p-4">
            <h2 className="font-semibold mb-2">Lägg till anställd</h2>
            <input type="text" placeholder="Namn" value={newName} onChange={e => setNewName(e.target.value)} className="mb-2 w-full px-3 py-2 border rounded" />
            <textarea placeholder="Beskrivning (valfritt)" value={newDesc} onChange={e => setNewDesc(e.target.value)} className="mb-2 w-full px-3 py-2 border rounded" />
            <input type="file" accept="image/*" onChange={handleImageChange} className="mb-2" />
            {imagePreview && <img src={imagePreview} alt="Preview" className="w-16 h-16 rounded-full mb-2 object-cover" />}
            <button onClick={handleAdd} disabled={saving} className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700 disabled:opacity-50">Lägg till</button>
          </div>
        </>
      )}
    </div>
  );
} 