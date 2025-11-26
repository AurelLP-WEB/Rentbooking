import React, { useState, useEffect } from 'react';
import { Edit2, Save, X, User, Mail, Phone, MapPin, Clock, Lock } from 'lucide-react';
import { storage } from '../../firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { ref as storageRef, deleteObject } from 'firebase/storage';
import Modal from 'react-modal';
import { useToast } from '../../context/ToastProvider';

export default function ProfileSettings({ userProfile, onUpdateProfile, onUpdatePassword, loading = false }) {
  const toast = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [profileData, setProfileData] = useState({
  foretag: '',
  foretagColor: '#ffffff',
  bannerUrl: '',
  logotypURL: '',
  beskrivning: '',
  telefon: '',
  adress: '',
  website: '',
  oppettider: '',
  anstallda: [],
  email: ''   // 👈 nou
});
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [logoPreview, setLogoPreview] = useState(userProfile?.logotypURL || '');
  const [logoFile, setLogoFile] = useState(null);
  const [bannerPreview, setBannerPreview] = useState(userProfile?.bannerUrl || '');
  const [bannerFile, setBannerFile] = useState(null);

  useEffect(() => {
  if (userProfile) {
    setProfileData({
      foretag: userProfile.foretag || userProfile.namn || '',
      foretagColor: userProfile.foretagColor || '#ffffff',
      bannerUrl: userProfile.bannerUrl || '',
      logotypURL: userProfile.logotypURL || '',
      beskrivning: userProfile.beskrivning || '',
      telefon: userProfile.telefon || '',
      adress: userProfile.adress || '',
      website: userProfile.website || '',
      oppettider: userProfile.oppettider || '',
      anstallda: userProfile.anstallda || [],
      email: userProfile.email || ''   // 👈 aici e noul câmp
    });
    setLogoPreview(userProfile.logotypURL || '');
    setBannerPreview(userProfile.bannerUrl || '');
  }
}, [userProfile]);

  const handleSaveProfile = async () => {
  let logotypURL = profileData.logotypURL || '';
  let bannerUrl = profileData.bannerUrl || '';
  if (logoFile) {
    logotypURL = await uploadLogoAndGetUrl(logoFile);
  }
  if (bannerFile) {
    bannerUrl = await uploadBannerAndGetUrl(bannerFile);
  }

  const updatedProfile = { 
    ...profileData, 
    logotypURL, 
    bannerUrl,
    email: userProfile?.email || profileData.email  // 👈 aici îl salvăm
  };

  onUpdateProfile && onUpdateProfile(updatedProfile);
  setIsEditing(false);
  setLogoFile(null);
  setBannerFile(null);
};


  const handleSavePassword = () => {
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      alert('Lösenorden matchar inte');
      return;
    }
    if (passwordData.newPassword.length < 6) {
      alert('Lösenordet måste vara minst 6 tecken');
      return;
    }
    onUpdatePassword && onUpdatePassword(passwordData.currentPassword, passwordData.newPassword);
    setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setIsChangingPassword(false);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setIsChangingPassword(false);
    // Återställ till ursprungliga värden
    if (userProfile) {
      setProfileData({
        foretag: userProfile.foretag || userProfile.namn || '',
        foretagColor: userProfile.foretagColor || '#ffffff',
        bannerUrl: userProfile.bannerUrl || '',
        logotypURL: userProfile.logotypURL || '',
        beskrivning: userProfile.beskrivning || '',
        telefon: userProfile.telefon || '',
        adress: userProfile.adress || '',
        website: userProfile.website || '',
        oppettider: userProfile.oppettider || '',
        anstallda: userProfile.anstallda || []
      });
      setLogoPreview(userProfile.logotypURL || '');
      setBannerPreview(userProfile.bannerUrl || '');
    }
    setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
  };

  // Hantera anställda
  const handleAddAnstalld = () => {
    setProfileData(prev => ({
      ...prev,
      anstallda: [...(prev.anstallda || []), { namn: '', roll: '', bild: '' }]
    }));
  };
  const handleRemoveAnstalld = (idx) => {
    setProfileData(prev => ({
      ...prev,
      anstallda: prev.anstallda.filter((_, i) => i !== idx)
    }));
  };
  const handleChangeAnstalld = (idx, field, value) => {
    setProfileData(prev => ({
      ...prev,
      anstallda: prev.anstallda.map((anst, i) => i === idx ? { ...anst, [field]: value } : anst)
    }));
  };
  const handleImageUpload = (idx, file) => {
    // Validera fil
    if (!file) return;
    
    if (!file.type.startsWith('image/')) {
      toast.error('Endast bildfiler tillåtna (.jpg, .png, .gif, .webp)');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Bilden får max vara 5MB');
      return;
    }

    // Här kan du lägga till logik för att ladda upp bilden till storage och spara URL
    // För demo: spara en local preview
    const reader = new FileReader();
    reader.onload = (e) => {
      handleChangeAnstalld(idx, 'bild', e.target.result);
    };
    reader.readAsDataURL(file);
  };

  // Hantera logotypuppladdning
  const handleLogoChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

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

    setLogoFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setLogoPreview(ev.target.result);
    reader.readAsDataURL(file);
  };

  // Lägg till bannerUrl i profileData state och i useEffect
  const handleBannerChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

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

    setBannerFile(file);
    const reader = new FileReader();
    reader.onload = (ev) => setBannerPreview(ev.target.result);
    reader.readAsDataURL(file);
  };

  // Ta bort gammal fil från Storage
  const deleteOldFile = async (fileUrl) => {
    if (!fileUrl || !fileUrl.includes('firebase')) return;
    
    try {
      const fileRef = storageRef(storage, fileUrl);
      await deleteObject(fileRef);
      console.log('🗑️ Old file deleted:', fileUrl);
    } catch (error) {
      // Ignorera fel om filen redan är borttagen eller inte existerar
      if (error.code !== 'storage/object-not-found') {
        console.warn('⚠️ Could not delete old file:', error);
      }
    }
  };

  // Ladda upp logotyp till Firebase Storage och returnera URL
  const uploadLogoAndGetUrl = async (file) => {
    if (!file) return '';
    
    // Ta bort gammal logotyp först
    if (userProfile?.logotypURL) {
      await deleteOldFile(userProfile.logotypURL);
    }

    const storageRef = ref(storage, `company_logos/${userProfile?.uid || 'temp'}_${Date.now()}`);
    await uploadBytes(storageRef, file);
    return await getDownloadURL(storageRef);
  };

  // Ladda upp banner till Firebase Storage och returnera URL
  const uploadBannerAndGetUrl = async (file) => {
    if (!file) return '';
    
    // Ta bort gammal banner först
    if (userProfile?.bannerUrl) {
      await deleteOldFile(userProfile.bannerUrl);
    }

    const storageRef = ref(storage, `company_banners/${userProfile?.uid || 'temp'}_${Date.now()}`);
    await uploadBytes(storageRef, file);
    return await getDownloadURL(storageRef);
  };

  return (
    <div className="bg-white rounded-xl shadow p-3 sm:p-4 min-h-[200px]">
      {/* Banner-bild överst */}
      <div className="w-full h-[220px] mb-4 rounded-xl overflow-hidden flex items-center justify-center bg-gray-100 relative">
        {(bannerPreview || logoPreview) && (
          <img
            src={bannerPreview || logoPreview}
            alt="Banner"
            className="w-full h-full object-cover"
            style={{ maxHeight: 220 }}
          />
        )}
        {/* Logotyp uppe till vänster ovanpå banner */}
        {logoPreview && (
          <img
            src={logoPreview}
            alt="Företagslogotyp"
            className="absolute top-4 left-4 w-20 h-20 rounded-full border-4 border-white shadow-lg object-cover bg-white"
            style={{ zIndex: 3 }}
          />
        )}
        {/* Företagsnamn overlay */}
        {profileData.foretag && (
          <div
            className="absolute top-0 right-0 flex items-start justify-end w-full h-full pointer-events-none"
            style={{ zIndex: 2, padding: '18px 28px' }}
          >
            <span
              className="text-3xl sm:text-5xl font-bold drop-shadow-lg text-right"
              style={{
                color: profileData.foretagColor || '#fff',
                textShadow: '0 2px 8px rgba(0,0,0,0.7)',
                wordBreak: 'break-word',
                maxWidth: '70%'
              }}
            >
              {profileData.foretag}
            </span>
          </div>
        )}
      </div>
      {/* Om ingen logotyp, visa standardavatar mindre */}
      {!logoPreview && (
        <div className="flex items-center gap-4 mb-4">
          <img
            src={'https://ui-avatars.com/api/?name=' + encodeURIComponent(profileData.foretag || 'Företag') + '&size=96&background=3b82f6&color=fff&bold=true'}
            alt="Företagslogotyp"
            className="w-20 h-20 sm:w-16 sm:h-16 rounded-full object-cover border border-gray-300"
          />
        </div>
      )}
      {/* Resten av profilformuläret */}
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-base sm:text-lg font-semibold">Profil & Inställningar</h2>
        <div className="flex gap-2">
          {!isEditing && !isChangingPassword && (
            <>
              <button
                onClick={() => setIsEditing(true)}
                className="p-2 text-blue-600 hover:bg-blue-50 rounded"
                title="Redigera profil"
              >
                <Edit2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsChangingPassword(true)}
                className="p-2 text-gray-600 hover:bg-gray-50 rounded"
                title="Byt lösenord"
              >
                <Lock className="w-4 h-4" />
              </button>
            </>
          )}
          {(isEditing || isChangingPassword) && (
            <>
              <button
                onClick={isEditing ? handleSaveProfile : handleSavePassword}
                className="p-2 text-green-600 hover:bg-green-50 rounded"
                title="Spara"
              >
                <Save className="w-4 h-4" />
              </button>
              <button
                onClick={handleCancel}
                className="p-2 text-red-600 hover:bg-red-50 rounded"
                title="Avbryt"
              >
                <X className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {loading ? (
        <div className="text-gray-500">Laddar profilinformation...</div>
      ) : isChangingPassword ? (
        /* Byt lösenord */
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-gray-700">Byt lösenord</h3>
          <input
            type="password"
            placeholder="Nuvarande lösenord"
            value={passwordData.currentPassword}
            onChange={(e) => setPasswordData(prev => ({ ...prev, currentPassword: e.target.value }))}
            className="w-full p-2 border border-gray-300 rounded text-sm"
          />
          <input
            type="password"
            placeholder="Nytt lösenord"
            value={passwordData.newPassword}
            onChange={(e) => setPasswordData(prev => ({ ...prev, newPassword: e.target.value }))}
            className="w-full p-2 border border-gray-300 rounded text-sm"
          />
          <input
            type="password"
            placeholder="Bekräfta nytt lösenord"
            value={passwordData.confirmPassword}
            onChange={(e) => setPasswordData(prev => ({ ...prev, confirmPassword: e.target.value }))}
            className="w-full p-2 border border-gray-300 rounded text-sm"
          />
        </div>
      ) : (
        /* Profilinformation */
        <div className="space-y-3 max-h-80 overflow-y-auto">
          {/* Företagslogotyp */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Företagslogotyp</label>
            <div className="flex items-center gap-4">
              <img
                src={logoPreview || 'https://ui-avatars.com/api/?name=' + encodeURIComponent(profileData.foretag || 'Företag') + '&size=96&background=3b82f6&color=fff&bold=true'}
                alt="Företagslogotyp"
                className="w-20 h-20 sm:w-16 sm:h-16 rounded-full object-cover border border-gray-300"
              />
              {isEditing && (
                <>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoChange}
                    className="text-xs"
                  />
                  <button
                    type="button"
                    className="ml-2 px-2 py-1 text-xs text-red-600 border border-red-300 rounded hover:bg-red-50"
                    onClick={() => {
                      setLogoPreview('');
                      setLogoFile(null);
                      setProfileData(prev => ({ ...prev, logotypURL: '' }));
                    }}
                  >
                    Ta bort logotyp
                  </button>
                </>
              )}
            </div>
            {isEditing && logoFile && (
              <div className="text-xs text-gray-500 mt-1">Förhandsgranskning. Bilden laddas upp när du sparar.</div>
            )}
          </div>

          <div className="mb-2">
            <label className="block text-xs font-medium text-gray-600 mb-1">Omslagsbild (banner)</label>
            {isEditing && (
              <input
                type="file"
                accept="image/*"
                onChange={handleBannerChange}
                className="text-xs"
              />
            )}
            {bannerPreview && (
              <div className="text-xs text-gray-500 mt-1">Förhandsgranskning. Bilden laddas upp när du sparar.</div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Företagsnamn</label>
            {isEditing ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={profileData.foretag}
                  onChange={(e) => setProfileData(prev => ({ ...prev, foretag: e.target.value }))}
                  className="w-full p-2 border border-gray-300 rounded text-sm"
                />
                <input
                  type="color"
                  value={profileData.foretagColor || '#ffffff'}
                  onChange={e => setProfileData(prev => ({ ...prev, foretagColor: e.target.value }))}
                  title="Välj färg på företagsnamnet"
                  className="w-8 h-8 p-0 border-none bg-transparent cursor-pointer"
                  style={{ minWidth: 32 }}
                />
              </div>
            ) : (
              <div className="text-sm text-gray-800">{profileData.foretag || '-'}</div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Beskrivning</label>
            {isEditing ? (
              <textarea
                value={profileData.beskrivning}
                onChange={(e) => setProfileData(prev => ({ ...prev, beskrivning: e.target.value }))}
                className="w-full p-2 border border-gray-300 rounded text-sm h-16 resize-none"
                placeholder="Beskriv ditt företag..."
              />
            ) : (
              <div className="text-sm text-gray-800">{profileData.beskrivning || 'Ingen beskrivning'}</div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Telefon</label>
              {isEditing ? (
                <input
                  type="tel"
                  value={profileData.telefon}
                  onChange={(e) => setProfileData(prev => ({ ...prev, telefon: e.target.value }))}
                  className="w-full p-2 border border-gray-300 rounded text-sm"
                />
              ) : (
                <div className="text-sm text-gray-800">{profileData.telefon || '-'}</div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Webbsida</label>
              {isEditing ? (
                <input
                  type="url"
                  value={profileData.website}
                  onChange={(e) => setProfileData(prev => ({ ...prev, website: e.target.value }))}
                  className="w-full p-2 border border-gray-300 rounded text-sm"
                />
              ) : (
                <div className="text-sm text-gray-800">{profileData.website || '-'}</div>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Adress</label>
            {isEditing ? (
              <input
                type="text"
                value={profileData.adress}
                onChange={(e) => setProfileData(prev => ({ ...prev, adress: e.target.value }))}
                className="w-full p-2 border border-gray-300 rounded text-sm"
              />
            ) : (
              <div className="text-sm text-gray-800">{profileData.adress || '-'}</div>
            )}
          </div>

          {/* Öppettider */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-2">Öppettider</label>
            {isEditing ? (
              <input
                type="text"
                value={profileData.oppettider}
                onChange={e => setProfileData(prev => ({ ...prev, oppettider: e.target.value }))}
                className="w-full p-2 border border-gray-300 rounded text-sm"
                placeholder="t.ex. Mån-Fre 10-16:00, Lör 10-14:00, Sön stängt"
              />
            ) : (
              <div className="text-sm text-gray-800">{profileData.oppettider || '-'}</div>
            )}
          </div>

          {/* Sektion för anställda */}
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Anställda</label>
            {profileData.anstallda && profileData.anstallda.length > 0 ? (
              <div className="space-y-2">
                {profileData.anstallda.map((anst, idx) => (
                  <div key={idx} className="flex items-center gap-2 border p-2 rounded">
                    {anst.bild ? (
                      <img src={anst.bild} alt="Profil" className="w-10 h-10 rounded-full object-cover" />
                    ) : (
                      <span className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center text-gray-400">👤</span>
                    )}
                    {isEditing ? (
                      <>
                        <input
                          type="text"
                          placeholder="Namn"
                          value={anst.namn}
                          onChange={e => handleChangeAnstalld(idx, 'namn', e.target.value)}
                          className="p-1 border rounded text-sm w-28"
                        />
                        <input
                          type="text"
                          placeholder="Roll"
                          value={anst.roll}
                          onChange={e => handleChangeAnstalld(idx, 'roll', e.target.value)}
                          className="p-1 border rounded text-sm w-28"
                        />
                        <input
                          type="file"
                          accept="image/*"
                          onChange={e => e.target.files[0] && handleImageUpload(idx, e.target.files[0])}
                          className="text-xs"
                        />
                        <button onClick={() => handleRemoveAnstalld(idx)} className="text-red-500 ml-2">Ta bort</button>
                      </>
                    ) : (
                      <div className="flex flex-col">
                        <span className="font-medium">{anst.namn}</span>
                        <span className="text-xs text-gray-500">{anst.roll}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-gray-400 text-sm">Inga anställda tillagda</div>
            )}
            {isEditing && (
              <button onClick={handleAddAnstalld} className="mt-2 px-3 py-1 bg-blue-100 text-blue-700 rounded text-xs">+ Lägg till anställd</button>
            )}
          </div>
        </div>
      )}
    </div>
  );
} 