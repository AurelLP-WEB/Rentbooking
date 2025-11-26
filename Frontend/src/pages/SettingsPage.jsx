import React, { useState } from 'react';
import { Shield, User, Building2, Settings, Mail, Lock } from 'lucide-react';
import { useAuth } from '../AuthProvider';
import { updateProfile, updateEmail, updatePassword } from 'firebase/auth';
import { doc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';

export default function SettingsPage() {
  const { user, userProfile } = useAuth();
  const [form, setForm] = useState({
    name: userProfile?.displayName || userProfile?.namn || '',
    email: user?.email || '',
    password: '',
    confirmPassword: '',
  });
  const [status, setStatus] = useState({ success: '', error: '', loading: false });

  let icon = User;
  let roleLabel = 'Kund';
  if (userProfile?.roll === 'admin') {
    icon = Shield;
    roleLabel = 'Admin';
  } else if (userProfile?.roll === 'foretag') {
    icon = Building2;
    roleLabel = 'Företag';
  }

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus({ success: '', error: '', loading: true });
    try {
      // Ändra namn
      if (form.name && form.name !== (userProfile?.displayName || userProfile?.namn)) {
        await updateProfile(auth.currentUser, { displayName: form.name });
        await updateDoc(doc(db, 'users', user.uid), { displayName: form.name, namn: form.name });
      }
      // Ändra e-post
      if (form.email && form.email !== user.email) {
        await updateEmail(auth.currentUser, form.email);
        await updateDoc(doc(db, 'users', user.uid), { email: form.email });
      }
      // Ändra lösenord
      if (form.password) {
        if (form.password.length < 6) throw new Error('Lösenordet måste vara minst 6 tecken');
        if (form.password !== form.confirmPassword) throw new Error('Lösenorden matchar inte');
        await updatePassword(auth.currentUser, form.password);
      }
      setStatus({ success: 'Dina uppgifter har uppdaterats!', error: '', loading: false });
    } catch (err) {
      setStatus({ success: '', error: err.message || 'Kunde inte uppdatera uppgifter', loading: false });
    }
  };

  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center">
      <div className="flex items-center gap-3 mb-4">
        <span className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-blue-100">
          {React.createElement(icon, { className: "w-6 h-6 text-blue-600" })}
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Kontoinställningar</h1>
      </div>
      <div className="text-lg text-gray-700 mb-2">Du är inloggad som <span className="font-semibold">{roleLabel}</span>.</div>
      <form onSubmit={handleSubmit} className="bg-white border border-gray-100 rounded-xl p-4 sm:p-8 shadow-md w-full max-w-md mt-6 space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="name">Namn</label>
          <input
            type="text"
            id="name"
            name="name"
            value={form.name}
            onChange={handleChange}
            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            autoComplete="name"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="email">E-post</label>
          <input
            type="email"
            id="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            autoComplete="email"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="password">Nytt lösenord</label>
          <input
            type="password"
            id="password"
            name="password"
            value={form.password}
            onChange={handleChange}
            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            autoComplete="new-password"
            placeholder="Lämna tomt för att behålla nuvarande lösenord"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1" htmlFor="confirmPassword">Bekräfta nytt lösenord</label>
          <input
            type="password"
            id="confirmPassword"
            name="confirmPassword"
            value={form.confirmPassword}
            onChange={handleChange}
            className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            autoComplete="new-password"
            placeholder="Upprepa nytt lösenord"
          />
        </div>
        {status.error && <div className="text-red-600 text-sm font-medium">{status.error}</div>}
        {status.success && <div className="text-green-600 text-sm font-medium">{status.success}</div>}
        <button
          type="submit"
          disabled={status.loading}
          className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-semibold py-3 px-4 rounded-lg transition-colors flex items-center justify-center"
        >
          {status.loading ? 'Sparar...' : 'Spara ändringar'}
        </button>
      </form>
    </div>
  );
} 