import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { ref as storageRef, uploadBytes, getDownloadURL, getStorage, deleteObject } from 'firebase/storage';
import { db } from '../firebase';
import { useToast } from '../context/ToastProvider';
import { useAuth } from '../AuthProvider';
import LoadingSpinner from '../components/LoadingSpinner';
import { uploadBytesResumable } from 'firebase/storage';

import { 
  Building2, 
  MapPin, 
  Upload, 
  Save,
  Camera,
  Phone,
  Mail,
  Globe,
  Clock,
  AlertCircle,
  CheckCircle,
  Trash2,
  ArrowLeft,
  Plus,
  X
} from 'lucide-react';

export default function ForetagsprofilForm() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user, userProfile } = useAuth();
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  
  // Företagsprofildata
  const [profileData, setProfileData] = useState({
    namn: '',
    beskrivning: '',
    adress: '',
    telefon: '',
    email: '',
    website: '',
    oppettider: '',
    kategorier: [],
    logotypURL: '',
    bannerUrl: '', // <-- NYTT
    foretagColor: '#3b82f6' // <-- NYTT, default blå
  });
  
  // UI state
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [newCategory, setNewCategory] = useState('');
  const [errors, setErrors] = useState({});
  const [hasChanges, setHasChanges] = useState(false);
  const [selectedBanner, setSelectedBanner] = useState(null);
  const [bannerPreview, setBannerPreview] = useState(null);

  // Fördefinierade kategorier
  const PREDEFINED_CATEGORIES = [
    'Hemstädning', 'Kontorsstädning', 'Flyttstädning', 'Fönsterputs', 
    'Mattvätt', 'Byggstädning', 'Trappstädning', 'Storstädning',
    'Slutstädning', 'Trädgård', 'Bil', 'Båt'
  ];

  // Ladda profil data från AuthProvider
  useEffect(() => {
    if (!user) {
      navigate('/foretag-auth');
      return;
    }

    console.log('🔍 Loading profile for user:', user.uid);

    
    if (userProfile && userProfile.roll === 'foretag') {

      console.log('👤 Available userProfile fields:', Object.keys(userProfile));
      console.log('🏢 userProfile företagsprofil:', userProfile.företagsprofil);
      
      // Debug: visa alla relevanta värden
      console.log('🔍 Profile values from AuthProvider:', {
        namn: userProfile.namn,
        foretag: userProfile.foretag,
        beskrivning: userProfile.beskrivning,
        telefon: userProfile.telefon,
        website: userProfile.website,
        hemsida: userProfile.hemsida,
        oppettider: userProfile.oppettider,
        oeppettider: userProfile.oeppettider,
        adress: userProfile.adress
      });

      // Debug bannerUrl specifikt
      console.log('🖼️ Banner URL debugging:', {
        'företagsprofil.bannerUrl': userProfile.företagsprofil?.bannerUrl,
        'userProfile.bannerUrl': userProfile.bannerUrl,
        'final bannerUrl': (userProfile.företagsprofil?.bannerUrl || userProfile.bannerUrl || '')
      });
      
      // Använd data från AuthProvider (som redan kombinerar users + foretagsProfil)
      const newProfileData = {
        namn: userProfile.foretag || userProfile.namn || '',
        beskrivning: userProfile.beskrivning || '',
        adress: userProfile.adress || '',
        telefon: userProfile.telefon || '',
        email: userProfile.email || user.email || '',
        website: userProfile.website || userProfile.hemsida || '',
        oppettider: userProfile.oppettider || userProfile.oeppettider || '',
        kategorier: Array.isArray(userProfile.kategorier) ? userProfile.kategorier : [],
        logotypURL: (userProfile.företagsprofil?.logotypURL || userProfile.logotypURL || ''),
        bannerUrl: (userProfile.företagsprofil?.bannerUrl || userProfile.bannerUrl || ''),
        foretagColor: (userProfile.företagsprofil?.foretagColor || userProfile.foretagColor || '#3b82f6')
      };
      
      console.log('📝 Setting profile data:', newProfileData);
      setProfileData(newProfileData);

      
      // Sätt även bannerPreview för korrekt visning
      setBannerPreview(newProfileData.bannerUrl || null);
      
      setLoading(false);
    } else if (userProfile) {
      console.log('❌ User is not a company, redirecting...');
      navigate('/');
    } else {

      // Vänta på att AuthProvider laddar profilen
      const timer = setTimeout(() => {
        if (!userProfile) {
          console.log('🚫 Timeout waiting for userProfile');
          setLoading(false);
        }
      }, 2000);
      
      return () => clearTimeout(timer);
    }
    
    // Cleanup function (empty for other cases)
    return () => {};
  }, [user, userProfile, navigate, toast]);

  // Hantera fältändringar
  const handleFieldChange = (field, value) => {
    setProfileData(prev => ({ ...prev, [field]: value }));
    setHasChanges(true);
    
    // Rensa fel för detta fält
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: null }));
    }
  };

  // Validering
  const validateForm = () => {
    const newErrors = {};
    
    if (!profileData.namn.trim()) {
      newErrors.namn = 'Företagsnamn är obligatoriskt';
    }
    
    if (!profileData.beskrivning.trim() || profileData.beskrivning.length < 50) {
      newErrors.beskrivning = 'Beskrivning måste vara minst 50 tecken';
    }
    
    if (!profileData.adress.trim()) {
      newErrors.adress = 'Adress är obligatorisk';
    }
    
    if (profileData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profileData.email)) {
      newErrors.email = 'Ogiltig e-postadress';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Hantera bildval
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validera fil
    if (!file.type.startsWith('image/')) {
      toast.error('Endast bildfiler tillåtna');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Bilden får max vara 5MB');
      return;
    }

    setSelectedImage(file);
    
    // Skapa preview
    const reader = new FileReader();
    reader.onload = (e) => setImagePreview(e.target.result);
    reader.readAsDataURL(file);
    setHasChanges(true);
  };

  // Ta bort gammal fil från Storage
  // FIX pentru CORS + 404 la ștergere
const deleteOldFile = async (fileUrl) => {
  if (!fileUrl || !fileUrl.includes('firebase')) return;

  try {
    const storage = getStorage();
    // CONVERTIM URL → PATH CORESPUNZĂTOR!
    const path = fileUrl.split('/o/')[1].split('?')[0]; 
    const fileRef = storageRef(storage, decodeURIComponent(path)); 

    await deleteObject(fileRef);
    console.log('🗑️ Old file deleted:', path);
  } catch (error) {
    if (error.code !== 'storage/object-not-found') {
      console.warn('⚠️ Could not delete old file:', error);
    }
  }
};


  // Ladda upp bild
  // Ladda upp bild
const uploadImage = async () => {
  if (!selectedImage) return profileData.logotypURL;
  if (!user) {
    toast.error("Trebuie să fii logat ca să încarci poze.");
    return;
  }

  setUploading(true);
  try {
    // Ștergem imaginea veche dacă există
    if (profileData.logotypURL) {
      await deleteOldFile(profileData.logotypURL);
    }

    const storage = getStorage();
    const fileRef = storageRef(storage, `logotyper/${user.uid}/${Date.now()}_${selectedImage.name}`);

    // ⚠️ folosim direct Firebase SDK, NICIODATĂ fetch / axios !!!
    const uploadTask = uploadBytesResumable(fileRef, selectedImage, {
      contentType: selectedImage.type,
    });

    return new Promise((resolve, reject) => {
      uploadTask.on(
        'state_changed',
        null,
        (error) => {
          console.error("Upload failed:", error);
          toast.error("Eroare la încărcarea imaginii!");
          reject(error);
        },
        async () => {
          const url = await getDownloadURL(uploadTask.snapshot.ref);
          resolve(url);
        }
      );
    });
  } catch (error) {
    console.error("Upload error:", error);
  } finally {
    setUploading(false);
  }
};



  // Hantera bannerbild
  const handleBannerChange = (e) => {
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
    setSelectedBanner(file);
    const reader = new FileReader();
    reader.onload = (e) => setBannerPreview(e.target.result);
    reader.readAsDataURL(file);
    setHasChanges(true);
  };

  const uploadBanner = async () => {
  if (!selectedBanner) return profileData.bannerUrl;

  setUploading(true);
  try {
    if (profileData.bannerUrl && selectedBanner) {
      await deleteOldFile(profileData.bannerUrl);
    }

    const storage = getStorage();
    const fileRef = storageRef(storage, `banners/${user.uid}_${Date.now()}`);

    const uploadTask = uploadBytesResumable(fileRef, selectedBanner, {
      contentType: selectedBanner.type,
    });

    return new Promise((resolve, reject) => {
      uploadTask.on(
        'state_changed',
        null,
        (error) => {
          reject(error);
        },
        async () => {
          const url = await getDownloadURL(uploadTask.snapshot.ref);
          resolve(url);
        }
      );
    });

  } catch (error) {
    toast.error('Kunde inte ladda upp omslagsbild');
    throw error;
  } finally {
    setUploading(false);
  }
};


  // Ta bort kategori
  const removeCategory = (categoryToRemove) => {
    const updatedCategories = profileData.kategorier.filter(cat => cat !== categoryToRemove);
    handleFieldChange('kategorier', updatedCategories);
  };

  // Lägg till kategori
  const addCategory = (categoryName = newCategory) => {
    const trimmedName = categoryName.trim();
    
    if (!trimmedName) {
      toast.warning('Ange ett kategorinamn');
      return;
    }

    if (profileData.kategorier.includes(trimmedName)) {
      toast.warning('Kategorin finns redan');
      return;
    }

    if (profileData.kategorier.length >= 10) {
      toast.warning('Du kan max ha 10 kategorier');
      return;
    }

    handleFieldChange('kategorier', [...profileData.kategorier, trimmedName]);
    setNewCategory('');
    toast.success(`Kategori "${trimmedName}" tillagd`);
  };

  // Spara profil
  const handleSave = async () => {
    if (!validateForm()) {
      toast.error('Kontrollera att alla fält är korrekt ifyllda');
      return;
    }

    setSaving(true);
    try {
      console.log('💾 Saving profile data...');
      
      // Ladda upp bild om en ny är vald
      const imageURL = await uploadImage();
      let bannerURL = profileData.bannerUrl;
      if (selectedBanner) {
        bannerURL = await uploadBanner();
      }
      
      // Förbered data för sparning
      const dataToSave = {
        ...profileData,
        logotypURL: imageURL,
        bannerUrl: bannerURL, // Skriv aldrig över med tomt/null
        foretagColor: profileData.foretagColor,
        updatedAt: new Date().toISOString(),
        updatedBy: user.uid
      };
      
      console.log('📝 Data to save:', dataToSave);
      
      // Spara till foretagsProfil
      await setDoc(doc(db, 'foretagsProfil', user.uid), dataToSave, { merge: true });
      
      // Synka viktiga fält till users kollektionen
      const userUpdateData = {
        beskrivning: dataToSave.beskrivning,
        telefon: dataToSave.telefon,
        adress: dataToSave.adress,
        logotypURL: dataToSave.logotypURL,
        kategorier: dataToSave.kategorier,
        // Mappa fältnamn korrekt
        hemsida: dataToSave.website,
        oeppettider: dataToSave.oppettider,
        foretagColor: dataToSave.foretagColor,
        updatedAt: dataToSave.updatedAt
      };
      
      await setDoc(doc(db, 'users', user.uid), userUpdateData, { merge: true });
      
      console.log('✅ Profile saved successfully');
      
      setSelectedImage(null);
      setImagePreview(null);
      setSelectedBanner(null);
      setBannerPreview(null);
      setHasChanges(false);
      
      toast.success('Företagsprofil sparad!');
      
    } catch (error) {
      console.error('❌ Error saving profile:', error);
      toast.error('Kunde inte spara profilen');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <LoadingSpinner size="large" />
          <p className="mt-4 text-gray-600">Laddar företagsprofil...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4">
        
        {/* Header */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <button
                onClick={() => navigate('/foretag/panel')}
                className="mr-4 p-2 text-gray-500 hover:text-gray-700 rounded-lg hover:bg-gray-100"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Redigera företagsprofil</h1>
                <p className="text-gray-600">Uppdatera din företagsinformation</p>
              </div>
            </div>
            
            {hasChanges && (
              <div className="flex items-center text-orange-600 bg-orange-50 px-3 py-2 rounded-lg">
                <AlertCircle className="w-4 h-4 mr-2" />
                Osparade ändringar
              </div>
            )}
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          
          {/* Logotyp sektion */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h3 className="text-lg font-semibold mb-4 flex items-center">
                <Camera className="w-5 h-5 mr-2 text-blue-600" />
                Logotyp
              </h3>
              
              <div className="text-center">
                <div className="w-32 h-32 mx-auto mb-4 relative">
                  <img
                    src={imagePreview || profileData.logotypURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(profileData.namn || 'Företag')}&size=128&background=3b82f6&color=ffffff`}
                    alt="Logotyp"
                    className="w-full h-full object-cover rounded-lg border-2 border-gray-200"
                  />
                  
                  {uploading && (
                    <div className="absolute inset-0 bg-black bg-opacity-50 rounded-lg flex items-center justify-center">
                      <LoadingSpinner size="small" />
                    </div>
                  )}
                </div>
                
                <label className="cursor-pointer block">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                    className="hidden"
                    disabled={uploading}
                  />
                  <div className="bg-blue-50 hover:bg-blue-100 border-2 border-dashed border-blue-300 rounded-lg p-3 transition-colors">
                    <Upload className="w-5 h-5 mx-auto mb-1 text-blue-600" />
                    <span className="text-sm text-blue-600">
                      {profileData.logotypURL ? 'Byt logotyp' : 'Välj logotyp'}
                    </span>
                  </div>
                </label>
                
                <p className="text-xs text-gray-500 mt-2">
                  Max 5MB • JPG, PNG
                </p>
              </div>
            </div>
          </div>

          {/* Huvudformulär */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Banner preview högst upp */}
            <div className="mb-6 relative">
              <div className="relative w-full h-48 rounded-lg overflow-hidden bg-gray-100 flex items-center justify-center">
                {bannerPreview || profileData.bannerUrl ? (
                  <img
                    src={bannerPreview || profileData.bannerUrl}
                    alt="Omslagsbild"
                    className="object-cover w-full h-full"
                  />
                ) : (
                  <span className="text-gray-400">Ingen omslagsbild</span>
                )}
                {/* Logotypen ovanpå bannerbilden, uppe till vänster */}
                <div className="absolute top-4 left-4 z-10">
                  <img
                    src={imagePreview || profileData.logotypURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(profileData.namn || 'Företag')}&size=96&background=3b82f6&color=fff&bold=true`}
                    alt="Logotyp"
                    className="w-20 h-20 rounded-full border-4 border-white shadow-md object-cover bg-white"
                    style={{ boxShadow: '0 2px 8px rgba(0,0,0,0.10)' }}
                  />
                </div>
                {/* Företagsnamn ovanpå bannerbilden, uppe till höger */}
                <div className="absolute top-6 right-6 z-10">
                  <span
                    className="text-3xl font-extrabold drop-shadow-lg select-none"
                    style={{ color: profileData.foretagColor || '#3b82f6', textShadow: '2px 2px 8px rgba(0,0,0,0.25)' }}
                  >
                    {profileData.namn}
                  </span>
                </div>
                <label className="absolute bottom-2 right-2 bg-white bg-opacity-80 px-3 py-1 rounded shadow cursor-pointer text-sm font-medium text-blue-700 hover:bg-blue-100">
                  <input type="file" accept="image/*" onChange={handleBannerChange} className="hidden" disabled={uploading} />
                  Byt omslagsbild
                </label>
              </div>
              <p className="text-xs text-gray-500 mt-1">Max 5MB • JPG, PNG</p>
            </div>

            {/* Grundläggande information */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h3 className="text-lg font-semibold mb-4 flex items-center">
                <Building2 className="w-5 h-5 mr-2 text-blue-600" />
                Grundläggande information
              </h3>
              
              <div className="grid md:grid-cols-2 gap-4">
                
                {/* Företagsnamn */}
                <div className="md:col-span-2">
                  <div className="flex items-center gap-2 mb-2">
                    <label className="block text-sm font-medium text-gray-700">
                      Företagsnamn *
                    </label>
                    <input
                      type="color"
                      value={profileData.foretagColor}
                      onChange={e => handleFieldChange('foretagColor', e.target.value)}
                      className="w-6 h-6 p-0 border-0 bg-transparent cursor-pointer"
                      title="Välj företagsfärg"
                      style={{ background: profileData.foretagColor, borderRadius: '50%' }}
                    />
                  </div>
                  <input
                    type="text"
                    value={profileData.namn}
                    onChange={(e) => handleFieldChange('namn', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                      errors.namn ? 'border-red-300' : 'border-gray-300'
                    }`}
                    placeholder="Ditt företagsnamn"
                  />
                  {errors.namn && (
                    <p className="mt-1 text-sm text-red-600">{errors.namn}</p>
                  )}
                </div>

                {/* Telefon */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    <Phone className="inline w-4 h-4 mr-1" />
                    Telefon
                  </label>
                  <input
                    type="tel"
                    value={profileData.telefon}
                    onChange={(e) => handleFieldChange('telefon', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="070-123 45 67"
                  />
                </div>

                {/* E-post */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    <Mail className="inline w-4 h-4 mr-1" />
                    E-post
                  </label>
                  <input
                    type="email"
                    value={profileData.email}
                    onChange={(e) => handleFieldChange('email', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                      errors.email ? 'border-red-300' : 'border-gray-300'
                    }`}
                    placeholder="info@företag.se"
                  />
                  {errors.email && (
                    <p className="mt-1 text-sm text-red-600">{errors.email}</p>
                  )}
                </div>

                {/* Hemsida */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    <Globe className="inline w-4 h-4 mr-1" />
                    Hemsida
                  </label>
                  <input
                    type="url"
                    value={profileData.website}
                    onChange={(e) => handleFieldChange('website', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                      errors.website ? 'border-red-300' : 'border-gray-300'
                    }`}
                    placeholder="https://www.företag.se"
                  />
                  {errors.website && (
                    <p className="mt-1 text-sm text-red-600">{errors.website}</p>
                  )}
                </div>

                {/* Öppettider */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    <Clock className="inline w-4 h-4 mr-1" />
                    Öppettider
                  </label>
                  <input
                    type="text"
                    value={profileData.oppettider}
                    onChange={(e) => handleFieldChange('oppettider', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Mån-Fre 08:00-17:00"
                  />
                </div>

                {/* Adress */}
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    <MapPin className="inline w-4 h-4 mr-1" />
                    Adress *
                  </label>
                  <input
                    type="text"
                    value={profileData.adress}
                    onChange={(e) => handleFieldChange('adress', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                      errors.adress ? 'border-red-300' : 'border-gray-300'
                    }`}
                    placeholder="Storgatan 1, 123 45 Stockholm"
                  />
                  {errors.adress && (
                    <p className="mt-1 text-sm text-red-600">{errors.adress}</p>
                  )}
                </div>

                {/* Beskrivning */}
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Företagsbeskrivning *
                  </label>
                  <textarea
                    value={profileData.beskrivning}
                    onChange={(e) => handleFieldChange('beskrivning', e.target.value)}
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                      errors.beskrivning ? 'border-red-300' : 'border-gray-300'
                    }`}
                    rows={4}
                    placeholder="Beskriv ditt företag och vilka tjänster ni erbjuder..."
                  />
                  <div className="flex justify-between items-center mt-1">
                    {errors.beskrivning ? (
                      <p className="text-sm text-red-600">{errors.beskrivning}</p>
                    ) : (
                      <p className="text-xs text-gray-500">Minst 50 tecken för bästa synlighet</p>
                    )}
                    <span className={`text-xs ${profileData.beskrivning.length < 50 ? 'text-red-500' : 'text-gray-500'}`}>
                      {profileData.beskrivning.length}/1000
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Kategorier */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h3 className="text-lg font-semibold mb-4">
                Tjänstekategorier ({profileData.kategorier.length}/10)
              </h3>
              
              {/* Valda kategorier */}
              {profileData.kategorier.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-4">
                  {profileData.kategorier.map((kategori, index) => (
                    <span
                      key={index}
                      className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm flex items-center"
                    >
                      {kategori}
                      <button
                        onClick={() => removeCategory(kategori)}
                        className="ml-2 text-blue-600 hover:text-blue-800"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              
              {/* Fördefinierade kategorier */}
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mb-4">
                {PREDEFINED_CATEGORIES
                  .filter(cat => !profileData.kategorier.includes(cat))
                  .map((kategori) => (
                    <button
                      key={kategori}
                      onClick={() => addCategory(kategori)}
                      className="text-left px-3 py-2 text-sm bg-gray-50 hover:bg-blue-50 hover:text-blue-600 rounded-lg transition-colors"
                      disabled={profileData.kategorier.length >= 10}
                    >
                      + {kategori}
                    </button>
                  ))}
              </div>
              
              {/* Egen kategori */}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Egen kategori..."
                  onKeyPress={(e) => e.key === 'Enter' && addCategory()}
                  disabled={profileData.kategorier.length >= 10}
                />
                <button
                  onClick={() => addCategory()}
                  disabled={!newCategory.trim() || profileData.kategorier.length >= 10}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 flex items-center"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Spara knapp */}
            <div className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex justify-end gap-3">
                <button
                  onClick={() => navigate('/foretag/panel')}
                  className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                  disabled={saving}
                >
                  Avbryt
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving || !hasChanges}
                  className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 flex items-center"
                >
                  {saving ? (
                    <>
                      <LoadingSpinner size="small" />
                      <span className="ml-2">Sparar...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4 mr-2" />
                      Spara ändringar
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}