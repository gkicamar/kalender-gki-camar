import React, { useState, useEffect, useRef } from 'react';
import { 
  Calendar as CalendarIcon, 
  Clock, 
  MapPin, 
  Users, 
  Shield, 
  Plus, 
  Trash2, 
  Edit2,
  CheckCircle, 
  AlertCircle, 
  LogOut, 
  LogIn, 
  Settings, 
  LayoutDashboard, 
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  Filter,
  Printer,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Share2,
  Repeat,
  KeyRound,
  Copy,
  Newspaper
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  getDoc,
  deleteDoc,
  doc,
  setDoc,
  updateDoc
} from 'firebase/firestore';
import {
  getAuth,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut
} from 'firebase/auth';
import {
  MAX_REPEAT,
  todayStr,
  addDaysStr,
  addMonthsStr,
  sortEvents,
  buildRecurrenceDates,
  describeRecurrence,
  getWeekRange,
  groupWeekEvents,
  buildAgendaHtml,
  buildAgendaText
} from './scheduleUtils';

const firebaseConfig = {
  apiKey: "AIzaSyCPcf246ewKmAfqyzZc00KRlfoR8t28YtI",
  authDomain: "kalender-gki-camar.firebaseapp.com",
  projectId: "kalender-gki-camar",
  storageBucket: "kalender-gki-camar.firebasestorage.app",
  messagingSenderId: "1081204099923",
  appId: "1:1081204099923:web:cf2f9081eefd1876556fa6"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

const DEFAULT_DEPARTMENTS = [
  "Majelis Jemaat",
  "Wilayah 1",
  "Wilayah 2",
  "Wilayah 3",
  "Wilayah 4",
  "Komisi Anak",
  "Komisi Remaja",
  "Komisi Pemuda",
  "Komisi Dewasa",
  "Komisi Usinda",
  "Komisi Perlawatan",
  "Komisi Seni & Kreatifitas",
  "Panitia Bulan Keluarga",
  "Panitia Hari Raya Gerejawi",
  "Panitia Family Camp"
];

const DEFAULT_ROOMS = [
  "Ruang Ibadah Utama",
  "Ruang Ibadah Remaja & Pemuda",
  "Ruang RPP Lantai 1",
  "Ruang RPP Lantai 2",
  "Di luar gereja",
  "Online - ZOOM Meeting"
];

// Daftar Hari Libur Nasional
const ID_HOLIDAYS = {
  "2026-01-01": "Tahun Baru Masehi",
  "2026-02-14": "Isra Mi'raj",
  "2026-03-03": "Hari Suci Nyepi",
  "2026-03-19": "Idul Fitri",
  "2026-03-20": "Cuti Bersama Idul Fitri",
  "2026-04-03": "Wafat Yesus Kristus",
  "2026-05-01": "Hari Buruh",
  "2026-05-14": "Kenaikan Yesus Kristus",
  "2026-05-26": "Idul Adha",
  "2026-06-01": "Hari Lahir Pancasila",
  "2026-07-16": "Tahun Baru Islam",
  "2026-08-17": "Hari Kemerdekaan RI",
  "2026-12-25": "Hari Raya Natal",
  // 2027 - SKB 3 Menteri No. 1205/3/2 Tahun 2026: 18 libur nasional + 8 cuti bersama
  "2027-01-01": "Tahun Baru Masehi",
  "2027-01-05": "Isra Mi'raj Nabi Muhammad SAW",
  "2027-02-05": "Cuti Bersama Tahun Baru Imlek",
  "2027-02-06": "Tahun Baru Imlek",
  "2027-03-08": "Hari Suci Nyepi",
  "2027-03-09": "Cuti Bersama Idul Fitri",
  "2027-03-10": "Idul Fitri",
  "2027-03-11": "Idul Fitri",
  "2027-03-12": "Cuti Bersama Idul Fitri",
  "2027-03-15": "Cuti Bersama Idul Fitri",
  "2027-03-25": "Cuti Bersama Wafat Yesus Kristus",
  "2027-03-26": "Wafat Yesus Kristus",
  "2027-03-28": "Hari Paskah",
  "2027-05-01": "Hari Buruh",
  "2027-05-06": "Kenaikan Yesus Kristus",
  "2027-05-17": "Idul Adha",
  "2027-05-18": "Cuti Bersama Idul Adha",
  "2027-05-19": "Cuti Bersama Waisak",
  "2027-05-20": "Hari Raya Waisak",
  "2027-06-01": "Hari Lahir Pancasila",
  "2027-06-06": "Tahun Baru Islam",
  "2027-08-15": "Maulid Nabi Muhammad SAW",
  "2027-08-17": "Hari Kemerdekaan RI",
  "2027-12-24": "Cuti Bersama Hari Raya Natal",
  "2027-12-25": "Hari Raya Natal",
  "2027-12-26": "Isra Mi'raj Nabi Muhammad SAW"
};

const formatDateID = (dateStr) => {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-');
  const dateObj = new Date(y, m - 1, d);
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${days[dateObj.getDay()]}, ${parseInt(d, 10)} ${months[dateObj.getMonth()]} ${y}`;
};

// Cek apakah jadwal sudah berlalu dari waktu saat ini
const isEventPast = (dateStr, endTimeStr) => {
  if (!dateStr || !endTimeStr) return false;
  const now = new Date();
  const eventEnd = new Date(`${dateStr}T${endTimeStr}:00`);
  return now > eventEnd;
};

export default function App() {
  const [user, setUser] = useState(null);
  const [view, setView] = useState('calendar'); 
  const [events, setEvents] = useState([]);
  const [departments, setDepartments] = useState(DEFAULT_DEPARTMENTS);
  const [rooms, setRooms] = useState(DEFAULT_ROOMS);
  const [registeredAccounts, setRegisteredAccounts] = useState([]);
  
  // Filter States
  const [selectedDate, setSelectedDate] = useState(null); 
  const [filterDept, setFilterDept] = useState('Semua'); 
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  
  // Auth Form State
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isRegister, setIsRegister] = useState(false);
  const [authDept, setAuthDept] = useState(DEFAULT_DEPARTMENTS[0]);
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPass, setAuthPass] = useState('');
  const [authError, setAuthError] = useState('');
  const [authInfo, setAuthInfo] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [showAuthPass, setShowAuthPass] = useState(false);
  
  // Event Form State
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState(null);
  const [eventTitle, setEventTitle] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [eventStartTime, setEventStartTime] = useState('09:00');
  const [eventEndTime, setEventEndTime] = useState('11:00');
  const [eventRoom, setEventRoom] = useState(DEFAULT_ROOMS[0]);
  const [eventDesc, setEventDesc] = useState('');
  const [eventFlyer, setEventFlyer] = useState(null);
  const [conflictWarning, setConflictWarning] = useState('');
  const [savingEvent, setSavingEvent] = useState(false);
  const [eventSpeaker, setEventSpeaker] = useState('');
  const [repeatFreq, setRepeatFreq] = useState('none');
  const [repeatUntil, setRepeatUntil] = useState('');
  const [confirmedSkipKey, setConfirmedSkipKey] = useState('');
  const [editScope, setEditScope] = useState('single');
  const [seriesDeleteTarget, setSeriesDeleteTarget] = useState(null);
  const [agendaDate, setAgendaDate] = useState(todayStr());

  // Detail Modal State
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState(null);

  // Settings Input State
  const [newDeptInput, setNewDeptInput] = useState('');
  const [newRoomInput, setNewRoomInput] = useState('');
  const [editingDeptIdx, setEditingDeptIdx] = useState(null);
  const [editDeptValue, setEditDeptValue] = useState('');
  const [editingRoomIdx, setEditingRoomIdx] = useState(null);
  const [editRoomValue, setEditRoomValue] = useState('');

  // Kelola Akun (PIC) State
  const [editingAccountId, setEditingAccountId] = useState(null);
  const [editAccountName, setEditAccountName] = useState('');
  const [editAccountDept, setEditAccountDept] = useState('');
  const [accountSearch, setAccountSearch] = useState('');

  const [currentMonth, setCurrentMonth] = useState(new Date());

  // Menandai uid yang sedang dalam proses registrasi, supaya listener onAuthStateChanged
  // tidak sempat memaksa keluar hanya karena dokumen profil "users" belum tersimpan.
  const skipProfileCheckRef = useRef(null);

  useEffect(() => {
    fetchData();
  }, []);

  // Pantau status login Firebase Auth. Saat sesi aktif (termasuk setelah refresh halaman),
  // ambil profil PIC dari koleksi "users". Jika profil tidak ada (mis. akun sudah dihapus
  // admin), paksa keluar.
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        return;
      }
      try {
        const snap = await getDoc(doc(db, "users", fbUser.uid));
        if (snap.exists()) {
          const profile = snap.data();
          setUser({ uid: fbUser.uid, department: profile.department, name: profile.name, role: profile.role });
        } else if (skipProfileCheckRef.current !== fbUser.uid) {
          // Bukan sesi registrasi yang sedang berjalan -> profil memang tidak ada (mis. dihapus admin).
          await signOut(auth);
          setUser(null);
        }
      } catch (e) {
        setUser(null);
      }
    });
    return () => unsub();
  }, []);

  const fetchData = async () => {
    try {
      const querySnapshot = await getDocs(collection(db, "events"));
      const eventsList = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      eventsList.sort((a, b) => new Date(a.date) - new Date(b.date) || a.startTime.localeCompare(b.startTime));
      setEvents(eventsList);

      const usersSnap = await getDocs(collection(db, "users"));
      const usersList = usersSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setRegisteredAccounts(usersList);
    } catch (e) {
      console.log("Mode offline aktif");
    }

    // Daftar Badan Pelayan & Ruangan yang dikelola admin (Firestore: settings/general).
    try {
      const settingsSnap = await getDoc(doc(db, "settings", "general"));
      if (settingsSnap.exists()) {
        const st = settingsSnap.data();
        if (Array.isArray(st.departments) && st.departments.length) setDepartments(st.departments);
        if (Array.isArray(st.rooms) && st.rooms.length) setRooms(st.rooms);
      }
    } catch {
      // Belum ada / belum diizinkan rules: tetap pakai daftar bawaan.
    }
  };

  const mapAuthError = (err) => {
    switch (err.code) {
      case 'auth/email-already-in-use':
        return 'Email ini sudah terdaftar! Silakan gunakan email lain atau langsung Login.';
      case 'auth/invalid-email':
        return 'Format email tidak valid.';
      case 'auth/weak-password':
        return 'Password terlalu pendek. Minimal 6 karakter.';
      case 'auth/user-not-found':
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
        return 'Email atau Password salah, atau akun belum terdaftar!';
      case 'auth/too-many-requests':
        return 'Terlalu banyak percobaan gagal. Coba lagi beberapa saat lagi.';
      default:
        return 'Terjadi kesalahan: ' + err.message;
    }
  };

  const handleLoginRegister = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthInfo('');

    if (!authEmail.trim() || !authPass.trim() || (isRegister && !authName.trim())) {
      setAuthError(isRegister ? 'Nama PIC, Email, dan Password wajib diisi!' : 'Email dan Password wajib diisi!');
      return;
    }

    const cleanEmail = authEmail.trim().toLowerCase();
    setAuthLoading(true);

    if (isRegister) {
      if (authDept !== "Majelis Jemaat") {
        const countDept = registeredAccounts.filter(acc => acc.department === authDept).length;
        if (countDept >= 3) {
          setAuthError(`Batas maksimal 3 akun untuk "${authDept}" telah tercapai.`);
          setAuthLoading(false);
          return;
        }
      }

      const cleanName = authName.trim().toLowerCase();
      const existing = registeredAccounts.find(acc => acc.name.toLowerCase() === cleanName);
      if (existing) {
        setAuthError('Nama PIC ini sudah terdaftar! Silakan gunakan nama lain atau langsung Login.');
        setAuthLoading(false);
        return;
      }

      const newProfile = {
        department: authDept,
        name: authName.trim(),
        email: cleanEmail,
        role: authDept === "Majelis Jemaat" ? "admin" : "member"
      };

      try {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, authPass);
        skipProfileCheckRef.current = cred.user.uid;
        await setDoc(doc(db, "users", cred.user.uid), newProfile);
        setRegisteredAccounts([...registeredAccounts, { id: cred.user.uid, ...newProfile }]);
        setUser({ uid: cred.user.uid, department: newProfile.department, name: newProfile.name, role: newProfile.role });
        skipProfileCheckRef.current = null;
        setIsAuthOpen(false);
        resetAuthForm();
      } catch (err) {
        setAuthError(mapAuthError(err));
      }
    } else {
      try {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, authPass);
        const snap = await getDoc(doc(db, "users", cred.user.uid));

        if (!snap.exists()) {
          await signOut(auth);
          setAuthError('Profil akun tidak ditemukan. Hubungi admin.');
          setAuthLoading(false);
          return;
        }

        const profile = snap.data();
        if (profile.department !== authDept) {
          await signOut(auth);
          setAuthError(`Akses Ditolak: Akun Anda terdaftar di "${profile.department}", bukan "${authDept}".`);
          setAuthLoading(false);
          return;
        }

        setUser({ uid: cred.user.uid, department: profile.department, name: profile.name, role: profile.role });
        setIsAuthOpen(false);
        resetAuthForm();
      } catch (err) {
        setAuthError(mapAuthError(err));
      }
    }
    setAuthLoading(false);
  };

  const handleForgotPassword = async () => {
    setAuthError('');
    setAuthInfo('');
    if (!authEmail.trim()) {
      setAuthError('Isi kolom Email terlebih dahulu untuk mengirim link reset password.');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, authEmail.trim().toLowerCase());
      setAuthInfo('Link reset password telah dikirim ke email Anda (jika terdaftar). Silakan cek inbox/folder spam.');
    } catch (err) {
      setAuthError(mapAuthError(err));
    }
  };

  const resetAuthForm = () => {
    setAuthName('');
    setAuthEmail('');
    setAuthPass('');
    setAuthError('');
    setAuthInfo('');
    setShowAuthPass(false);
  };

  const handleFlyerUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    // Validasi ukuran agar database tidak bengkak
    if (file.size > 2 * 1024 * 1024) {
      alert("Ukuran flyer terlalu besar. Maksimal 2MB!");
      return;
    }

    const reader = new FileReader();
    reader.onload = (evt) => {
      // Kompresi image via Canvas
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 800;
        let width = img.width;
        let height = img.height;
        if (width > MAX_WIDTH) {
          height = Math.round((height * MAX_WIDTH) / width);
          width = MAX_WIDTH;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.6); // 60% quality
        setEventFlyer(dataUrl);
      };
      img.src = evt.target.result;
    };
    reader.readAsDataURL(file);
  };

  const checkConflict = (date, startTime, endTime, room, exclude = []) => {
    if (room === "Di luar gereja") return false;
    const ex = new Set([].concat(exclude));
    return events.some(ev => !ex.has(ev.id) && ev.date === date && ev.room === room && startTime < ev.endTime && endTime > ev.startTime);
  };

  // Kirim notifikasi email ke semua akun terdaftar saat ada jadwal baru ATAU diubah.
  // Jadwal rutin cukup 1 email ringkasan per seri (bukan per tanggal) supaya kuota harian
  // Gmail tidak cepat habis. Best-effort: kalau gagal, jadwal tetap tersimpan.
  const notifyEventChange = async (eventData, isUpdate, recurrenceText = '') => {
    try {
      const idToken = await auth.currentUser?.getIdToken();
      if (!idToken) return;
      await fetch('/api/notify-new-event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ ...eventData, isUpdate, recurrenceText }),
      });
    } catch (e) {
      console.log('Notifikasi email tidak terkirim:', e.message);
    }
  };

  const closeEventForm = () => {
    setIsEventModalOpen(false);
    resetEventForm();
  };

  const handleSaveEvent = async (e) => {
    e.preventDefault();
    if (savingEvent) return; // cegah klik dobel yang membuat jadwal kembar
    setConflictWarning('');

    if (!eventTitle || !eventDate || !eventStartTime || !eventEndTime) {
      alert('Semua kolom wajib diisi!');
      return;
    }
    if (eventStartTime >= eventEndTime) {
      alert('Jam selesai harus lebih akhir dari jam mulai!');
      return;
    }

    const original = editingEventId ? events.find(ev => ev.id === editingEventId) : null;
    const common = {
      title: eventTitle,
      startTime: eventStartTime,
      endTime: eventEndTime,
      room: eventRoom,
      speaker: eventSpeaker.trim(),
      description: eventDesc,
      // Saat diedit, Badan Pelayan & PIC tetap milik pembuat aslinya (admin yang mengedit tidak mengambil alih).
      department: original ? original.department : user.department,
      pic: original ? original.pic : user.name,
      updatedAt: new Date().toISOString()
    };

    setSavingEvent(true);
    try {
      if (!original && repeatFreq !== 'none') await createRecurringEvents(common);
      else if (original?.seriesId && editScope === 'series') await updateSeriesFromHere(original, common);
      else await saveSingleEvent(original, common);
    } finally {
      setSavingEvent(false);
    }
  };

  const saveSingleEvent = async (original, common) => {
    if (checkConflict(eventDate, eventStartTime, eventEndTime, eventRoom, editingEventId)) {
      setConflictWarning(`⚠️ PENTING: Ruangan "${eventRoom}" sudah dipakai pada jam tersebut! Silakan pilih waktu/ruangan lain.`);
      return;
    }
    const eventData = { ...common, date: eventDate, flyer: eventFlyer };
    try {
      if (original) {
        await updateDoc(doc(db, "events", original.id), eventData);
        setEvents(prev => sortEvents(prev.map(ev => ev.id === original.id ? { ...ev, ...eventData } : ev)));
      } else {
        const docRef = await addDoc(collection(db, "events"), { ...eventData, createdAt: common.updatedAt });
        setEvents(prev => sortEvents([...prev, { id: docRef.id, ...eventData }]));
      }
      notifyEventChange(eventData, !!original);
      closeEventForm();
    } catch (err) {
      alert('Gagal menyimpan jadwal: ' + err.message);
    }
  };

  // Jadwal rutin disimpan sebagai jadwal biasa (satu per tanggal) dengan seriesId yang sama,
  // jadi kalender, tabel, cetak & deteksi bentrok tetap bekerja seperti biasa.
  const createRecurringEvents = async (common) => {
    if (!repeatUntil || repeatUntil < eventDate) {
      alert('Isi "Sampai tanggal" untuk jadwal rutin (tidak boleh sebelum tanggal mulai).');
      return;
    }
    const dates = buildRecurrenceDates(eventDate, repeatUntil, repeatFreq);
    const conflicts = dates.filter(d => checkConflict(d, eventStartTime, eventEndTime, eventRoom));
    const freeDates = dates.filter(d => !conflicts.includes(d));
    if (freeDates.length === 0) {
      setConflictWarning(`⚠️ Semua tanggal bentrok: ruangan "${eventRoom}" sudah dipakai pada jam tersebut.`);
      return;
    }
    if (conflicts.length > 0 && confirmedSkipKey !== currentRepeatKey) {
      setConfirmedSkipKey(currentRepeatKey);
      setConflictWarning(`⚠️ ${conflicts.length} tanggal bentrok (ruangan "${eventRoom}" sudah dipakai): ${conflicts.map(formatDateID).join('; ')}. Tekan tombol simpan sekali lagi untuk tetap menyimpan dan MELEWATI tanggal tersebut.`);
      return;
    }
    const seriesId = doc(collection(db, "events")).id;
    const recurrence = { freq: repeatFreq, until: repeatUntil };
    const results = await Promise.allSettled(freeDates.map(date => {
      const data = { ...common, date, flyer: null, seriesId, recurrence };
      return addDoc(collection(db, "events"), { ...data, createdAt: common.updatedAt }).then(ref => ({ id: ref.id, ...data }));
    }));
    const created = sortEvents(results.filter(r => r.status === 'fulfilled').map(r => r.value));
    if (created.length === 0) {
      alert('Gagal menyimpan jadwal rutin: ' + (results[0]?.reason?.message || 'silakan coba lagi.'));
      return;
    }
    setEvents(prev => sortEvents([...prev, ...created]));
    notifyEventChange(created[0], false, `${describeRecurrence(repeatFreq, eventDate)}, ${formatDateID(created[0].date)} s/d ${formatDateID(created[created.length - 1].date)} (${created.length} jadwal)`);
    const failed = results.length - created.length;
    alert(`${created.length} jadwal rutin tersimpan.` +
      (conflicts.length ? ` ${conflicts.length} tanggal dilewati karena bentrok.` : '') +
      (failed ? ` ${failed} gagal disimpan, silakan cek kembali.` : ''));
    closeEventForm();
  };

  // Edit "jadwal ini & berikutnya" dalam satu seri: tanggal masing-masing tetap, data lain ikut berubah.
  const updateSeriesFromHere = async (original, common) => {
    const targets = events.filter(ev => ev.seriesId === original.seriesId && ev.date >= original.date);
    const targetIds = targets.map(t => t.id);
    const conflicts = targets.filter(t => checkConflict(t.date, eventStartTime, eventEndTime, eventRoom, targetIds));
    if (conflicts.length > 0) {
      setConflictWarning(`⚠️ ${conflicts.length} jadwal dalam seri ini akan bentrok di ruangan "${eventRoom}": ${conflicts.map(c => formatDateID(c.date)).join('; ')}. Ubah jam/ruangan, atau pilih "Jadwal ini saja".`);
      return;
    }
    const patch = {
      title: common.title,
      startTime: common.startTime,
      endTime: common.endTime,
      room: common.room,
      speaker: common.speaker,
      description: common.description,
      updatedAt: common.updatedAt
    };
    const results = await Promise.allSettled(targets.map(t =>
      updateDoc(doc(db, "events", t.id), t.id === original.id ? { ...patch, flyer: eventFlyer } : patch)));
    const okIds = new Set(targets.filter((_, i) => results[i].status === 'fulfilled').map(t => t.id));
    if (okIds.size === 0) {
      alert('Gagal menyimpan perubahan: ' + (results[0]?.reason?.message || 'silakan coba lagi.'));
      return;
    }
    setEvents(prev => sortEvents(prev.map(ev => okIds.has(ev.id)
      ? { ...ev, ...patch, ...(ev.id === original.id ? { flyer: eventFlyer } : {}) }
      : ev)));
    notifyEventChange({ ...original, ...patch, flyer: eventFlyer }, true, `Berlaku untuk ${okIds.size} jadwal rutin mulai ${formatDateID(original.date)}`);
    if (okIds.size < targets.length) alert(`${targets.length - okIds.size} jadwal gagal diubah, silakan cek kembali.`);
    closeEventForm();
  };

  const openEditModal = (ev) => {
    setEditingEventId(ev.id);
    setEventTitle(ev.title);
    setEventDate(ev.date);
    setEventStartTime(ev.startTime);
    setEventEndTime(ev.endTime);
    setEventRoom(ev.room);
    setEventSpeaker(ev.speaker || '');
    setEventDesc(ev.description || '');
    setEventFlyer(ev.flyer || null);
    setRepeatFreq('none');
    setEditScope('single');
    setConfirmedSkipKey('');
    setConflictWarning('');
    setIsEventModalOpen(true);
  };

  const resetEventForm = () => {
    setEditingEventId(null);
    setEventTitle('');
    setEventDate('');
    setEventStartTime('09:00');
    setEventEndTime('11:00');
    setEventRoom(prev => (rooms.includes(prev) ? prev : rooms[0]));
    setEventSpeaker('');
    setEventDesc('');
    setEventFlyer(null);
    setRepeatFreq('none');
    setRepeatUntil('');
    setConfirmedSkipKey('');
    setEditScope('single');
    setConflictWarning('');
  };

  const handleRepeatFreqChange = (freq) => {
    setRepeatFreq(freq);
    if (freq !== 'none' && !repeatUntil && eventDate) setRepeatUntil(addMonthsStr(eventDate, 3));
  };

  const handleDeleteEvent = (ev) => {
    if (user.role !== 'admin' && user.department !== ev.department) {
      alert('Akses Ditolak: Anda hanya boleh menghapus jadwal milik Badan Pelayan Anda sendiri.');
      return;
    }
    if (ev.seriesId && events.some(x => x.seriesId === ev.seriesId && x.id !== ev.id && x.date >= ev.date)) {
      setSeriesDeleteTarget(ev); // tanya: hapus satu tanggal atau seri berikutnya
      return;
    }
    if (window.confirm('Yakin ingin menghapus jadwal kegiatan ini?')) deleteEvents([ev]);
  };

  const deleteEvents = async (list) => {
    const results = await Promise.allSettled(list.map(x => deleteDoc(doc(db, "events", x.id))));
    const okIds = new Set(list.filter((_, i) => results[i].status === 'fulfilled').map(x => x.id));
    setEvents(prev => prev.filter(x => !okIds.has(x.id)));
    if (okIds.size < list.length) alert(`${list.length - okIds.size} jadwal gagal dihapus, silakan coba lagi.`);
  };

  const openEditAccount = (acc) => {
    setEditingAccountId(acc.id);
    setEditAccountName(acc.name);
    setEditAccountDept(acc.department);
  };

  const cancelEditAccount = () => {
    setEditingAccountId(null);
    setEditAccountName('');
    setEditAccountDept('');
  };

  // Password tidak lagi dikelola di sini - password dipegang penuh oleh Firebase Authentication
  // dan tidak bisa dilihat/diubah paksa oleh admin. Gunakan handleSendResetPassword di bawah.
  const handleSaveAccount = async (accId) => {
    if (!editAccountName.trim()) {
      alert('Nama PIC wajib diisi!');
      return;
    }

    const cleanName = editAccountName.trim().toLowerCase();
    const duplicate = registeredAccounts.find(
      acc => acc.id !== accId && acc.name.toLowerCase() === cleanName
    );
    if (duplicate) {
      alert('Nama PIC ini sudah dipakai akun lain! Silakan gunakan nama lain.');
      return;
    }

    const updatedData = {
      name: editAccountName.trim(),
      department: editAccountDept,
      role: editAccountDept === "Majelis Jemaat" ? "admin" : "member"
    };

    try {
      await updateDoc(doc(db, "users", accId), updatedData);
    } catch (e) {
      alert('Gagal menyimpan perubahan. Coba lagi.');
      return;
    }

    const updatedAccounts = registeredAccounts.map(acc =>
      acc.id === accId ? { ...acc, ...updatedData } : acc
    );
    setRegisteredAccounts(updatedAccounts);

    // Jika akun yang diedit adalah akun yang sedang login, sinkronkan sesi login saat ini
    if (user && user.uid === accId) {
      setUser({ ...user, department: updatedData.department, name: updatedData.name, role: updatedData.role });
    }

    cancelEditAccount();
  };

  const handleSendResetPassword = async (acc) => {
    if (!acc.email) {
      alert('Akun ini tidak memiliki email tercatat.');
      return;
    }
    if (!window.confirm(`Kirim email reset password ke "${acc.name}" (${acc.email})?`)) return;
    try {
      await sendPasswordResetEmail(auth, acc.email);
      alert(`Email reset password telah dikirim ke ${acc.email}.`);
    } catch (err) {
      alert('Gagal mengirim email reset password: ' + err.message);
    }
  };

  const handleDeleteAccount = async (acc) => {
    if (acc.department === "Majelis Jemaat" && registeredAccounts.filter(a => a.department === "Majelis Jemaat").length <= 1) {
      alert('Tidak bisa menghapus. Minimal harus ada 1 akun Majelis Jemaat aktif.');
      return;
    }
    if (!window.confirm(`Yakin ingin menghapus akun "${acc.name}" (${acc.department})? Ini akan menghapus profilnya dari sistem (akses ke aplikasi langsung dicabut); kredensial login Firebase-nya perlu dihapus manual di Firebase Console jika ingin membersihkan total.`)) return;

    try {
      await deleteDoc(doc(db, "users", acc.id));
    } catch (e) {
      // Tetap hapus lokal walau offline
    }
    setRegisteredAccounts(registeredAccounts.filter(a => a.id !== acc.id));
  };

  // ===== Pengaturan Badan Pelayan & Ruangan (Firestore: settings/general) =====
  const saveSettings = async (patch) => {
    try {
      await setDoc(doc(db, "settings", "general"), patch, { merge: true });
      return true;
    } catch (e) {
      alert('Gagal menyimpan ke database: ' + e.message + '\nPastikan Firestore Rules terbaru sudah dipublish.');
      return false;
    }
  };

  const handleAddDepartment = async () => {
    const name = newDeptInput.trim();
    if (!name || departments.includes(name)) return;
    const next = [...departments, name];
    if (await saveSettings({ departments: next })) { setDepartments(next); setNewDeptInput(''); }
  };

  // Ganti nama ikut memperbarui akun & jadwal yang memakai nama lama, supaya PIC-nya tetap bisa login.
  const handleRenameDepartment = async (idx) => {
    const oldName = departments[idx];
    const newName = editDeptValue.trim();
    if (!newName || newName === oldName) { setEditingDeptIdx(null); return; }
    if (departments.includes(newName)) { alert('Nama Badan Pelayan tersebut sudah ada.'); return; }
    const next = departments.map((d, i) => (i === idx ? newName : d));
    if (!(await saveSettings({ departments: next }))) return;
    setDepartments(next);
    setEditingDeptIdx(null);
    const res = await Promise.allSettled([
      ...registeredAccounts.filter(a => a.department === oldName).map(a => updateDoc(doc(db, "users", a.id), { department: newName })),
      ...events.filter(ev => ev.department === oldName).map(ev => updateDoc(doc(db, "events", ev.id), { department: newName })),
    ]);
    setRegisteredAccounts(prev => prev.map(a => (a.department === oldName ? { ...a, department: newName } : a)));
    setEvents(prev => prev.map(ev => (ev.department === oldName ? { ...ev, department: newName } : ev)));
    const failed = res.filter(r => r.status === 'rejected').length;
    if (failed) alert(`${failed} data akun/jadwal gagal ikut diperbarui, silakan cek kembali.`);
  };

  const handleDeleteDepartment = async (idx) => {
    const name = departments[idx];
    const count = registeredAccounts.filter(a => a.department === name).length;
    if (count > 0) { alert(`Tidak bisa dihapus: masih ada ${count} akun PIC di "${name}". Pindahkan dulu lewat Kelola Akun.`); return; }
    if (!window.confirm(`Hapus "${name}" dari daftar Badan Pelayan?`)) return;
    const next = departments.filter((_, i) => i !== idx);
    if (await saveSettings({ departments: next })) setDepartments(next);
  };

  const handleAddRoom = async () => {
    const name = newRoomInput.trim();
    if (!name || rooms.includes(name)) return;
    const next = [...rooms, name];
    if (await saveSettings({ rooms: next })) { setRooms(next); setNewRoomInput(''); }
  };

  const handleRenameRoom = async (idx) => {
    const oldName = rooms[idx];
    const newName = editRoomValue.trim();
    if (!newName || newName === oldName) { setEditingRoomIdx(null); return; }
    if (rooms.includes(newName)) { alert('Nama ruangan tersebut sudah ada.'); return; }
    const next = rooms.map((r, i) => (i === idx ? newName : r));
    if (!(await saveSettings({ rooms: next }))) return;
    setRooms(next);
    setEditingRoomIdx(null);
    const res = await Promise.allSettled(events.filter(ev => ev.room === oldName).map(ev => updateDoc(doc(db, "events", ev.id), { room: newName })));
    setEvents(prev => prev.map(ev => (ev.room === oldName ? { ...ev, room: newName } : ev)));
    const failed = res.filter(r => r.status === 'rejected').length;
    if (failed) alert(`${failed} jadwal gagal ikut diperbarui, silakan cek kembali.`);
  };

  const handleDeleteRoom = async (idx) => {
    const name = rooms[idx];
    if (!window.confirm(`Hapus ruangan "${name}" dari daftar? Jadwal lama yang memakai ruangan ini tetap tersimpan.`)) return;
    const next = rooms.filter((_, i) => i !== idx);
    if (await saveSettings({ rooms: next })) setRooms(next);
  };

  // ===== Nilai turunan untuk form jadwal rutin =====
  const currentRepeatKey = [eventDate, repeatUntil, repeatFreq, eventStartTime, eventEndTime, eventRoom].join('|');
  const repeatPreview = (!editingEventId && repeatFreq !== 'none' && eventDate && repeatUntil && repeatUntil >= eventDate)
    ? buildRecurrenceDates(eventDate, repeatUntil, repeatFreq)
    : null;
  const editingEvent = editingEventId ? events.find(ev => ev.id === editingEventId) : null;
  const editingSeriesCount = editingEvent?.seriesId
    ? events.filter(ev => ev.seriesId === editingEvent.seriesId && ev.date >= editingEvent.date).length
    : 0;

  // ===== Agenda Sepekan (format warta cetak) =====
  const agendaWeek = getWeekRange(agendaDate);
  const agendaGroups = groupWeekEvents(events, agendaWeek.start, agendaWeek.end);
  const agendaHtml = buildAgendaHtml(agendaGroups);

  const handleCopyAgenda = async () => {
    const text = buildAgendaText(agendaGroups);
    try {
      if (window.ClipboardItem && navigator.clipboard?.write) {
        await navigator.clipboard.write([new window.ClipboardItem({
          'text/html': new Blob([agendaHtml], { type: 'text/html' }),
          'text/plain': new Blob([text], { type: 'text/plain' }),
        })]);
      } else {
        const box = document.createElement('div');
        box.innerHTML = agendaHtml;
        box.style.cssText = 'position:fixed;left:-9999px;top:0;';
        document.body.appendChild(box);
        const range = document.createRange();
        range.selectNodeContents(box);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        document.execCommand('copy');
        sel.removeAllRanges();
        box.remove();
      }
      alert('Agenda sepekan sudah disalin. Buka dokumen warta (Word / Google Docs), lalu Tempel (Paste).');
    } catch {
      alert('Gagal menyalin otomatis. Silakan gunakan tombol "Cetak / PDF".');
    }
  };

  const isAdmin = user && user.role === 'admin';

  // Kalender: jika belum pilih tanggal tertentu, kegiatan yang sudah "Selesai" disembunyikan.
  // Begitu satu tanggal diklik, seluruh kegiatan di tanggal itu ditampilkan (termasuk yang sudah selesai).
  const displayEventsCalendar = selectedDate
    ? events.filter(ev => ev.date === selectedDate)
    : events.filter(ev => !isEventPast(ev.date, ev.endTime));

  const hiddenPastCount = selectedDate ? 0 : events.length - displayEventsCalendar.length;

  // Filter Khusus Tabel: Berdasarkan Badan Pelayan dan Rentang Tanggal
  // Kegiatan "Selesai" ikut disembunyikan kecuali user sudah memilih rentang tanggal (Dari/S.D.)
  const isTableDateFiltered = !!(filterStartDate || filterEndDate);
  const displayEventsTable = events.filter(ev => {
    const matchDept = filterDept === 'Semua' || ev.department === filterDept;
    const matchStart = !filterStartDate || ev.date >= filterStartDate;
    const matchEnd = !filterEndDate || ev.date <= filterEndDate;
    const matchPast = isTableDateFiltered || !isEventPast(ev.date, ev.endTime);
    return matchDept && matchStart && matchEnd && matchPast;
  });

  const hiddenPastTableCount = isTableDateFiltered ? 0 : events.filter(ev => {
    const matchDept = filterDept === 'Semua' || ev.department === filterDept;
    return matchDept && isEventPast(ev.date, ev.endTime);
  }).length;

  const tableEmptyText = hiddenPastTableCount > 0
    ? `Tidak ada kegiatan mendatang. (${hiddenPastTableCount} kegiatan selesai disembunyikan, pilih rentang tanggal untuk melihat)`
    : 'Belum ada data jadwal.';

  const handlePrint = () => {
    window.print();
  };

  const buildShareText = (ev) => {
    return `📅 ${ev.title}\n🗓️ ${formatDateID(ev.date)}\n⏰ ${ev.startTime} - ${ev.endTime} WIB\n📍 ${ev.room}\n🏷️ ${ev.department}${ev.description ? `\n\n${ev.description}` : ''}\n\nInfo lengkap: Kalender GKI Camar`;
  };

  const handleShareEvent = async (ev) => {
    const text = buildShareText(ev);
    if (navigator.share) {
      try {
        await navigator.share({ title: ev.title, text });
      } catch (e) {
        // Dibatalkan oleh pengguna, tidak perlu ditangani
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      alert('Detail kegiatan disalin ke clipboard. Silakan tempel (paste) ke WhatsApp/Email.');
    } catch (e) {
      alert(text);
    }
  };

  // Filter Kelola Akun berdasarkan pencarian nama/badan pelayan
  const displayAccounts = registeredAccounts.filter(acc => {
    const q = accountSearch.trim().toLowerCase();
    if (!q) return true;
    return acc.name.toLowerCase().includes(q) || acc.department.toLowerCase().includes(q);
  });

  const renderCalendar = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay(); 
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    
    const prevMonth = () => setCurrentMonth(new Date(year, month - 1, 1));
    const nextMonth = () => setCurrentMonth(new Date(year, month + 1, 1));
    const monthNames = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

    const blanks = Array.from({ length: firstDay });
    const days = Array.from({ length: daysInMonth });
    const today = todayStr();

    return (
      <div className="bg-white rounded-3xl p-6 shadow-md border border-blue-100 mb-8 print:hidden">
        <div className="flex justify-between items-center mb-6 px-2">
          <button onClick={prevMonth} className="p-2.5 bg-slate-50 hover:bg-blue-600 hover:text-white rounded-xl text-slate-600 transition shadow-sm">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h3 className="font-extrabold text-blue-900 text-xl uppercase tracking-widest drop-shadow-sm">
            {monthNames[month]} {year}
          </h3>
          <button onClick={nextMonth} className="p-2.5 bg-slate-50 hover:bg-blue-600 hover:text-white rounded-xl text-slate-600 transition shadow-sm">
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
        
        <div className="grid grid-cols-7 gap-2 md:gap-3">
          {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map(d => (
            <div key={d} className={`text-center text-xs md:text-sm font-black pb-3 uppercase tracking-wider ${d === 'Min' ? 'text-red-500' : 'text-slate-400'}`}>
              {d}
            </div>
          ))}
          
          {blanks.map((_, i) => <div key={`blank-${i}`} className="p-3"></div>)}
          
          {days.map((_, i) => {
            const dateNum = i + 1;
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(dateNum).padStart(2, '0')}`;
            const isSunday = new Date(year, month, dateNum).getDay() === 0;
            const holidayName = ID_HOLIDAYS[dateStr];
            const isRedDay = isSunday || holidayName;
            
            const dayEvents = events.filter(e => e.date === dateStr);
            const hasEvent = dayEvents.length > 0;
            const isSelected = selectedDate === dateStr;
            const isToday = dateStr === today;

            return (
              <div 
                key={dateNum} 
                onClick={() => setSelectedDate(isSelected ? null : dateStr)}
                className={`relative flex flex-col items-center justify-center p-3 md:p-4 rounded-2xl border-2 transition cursor-pointer ${isToday ? 'ring-2 ring-amber-400 ring-offset-1' : ''}
                  ${isSelected ? 'border-blue-600 bg-blue-100 shadow-inner' : 
                    hasEvent ? 'border-blue-200 bg-blue-50/70 hover:border-blue-400' : 
                    'border-transparent hover:bg-slate-100'}`}
                title={holidayName ? `${holidayName}` : (hasEvent ? `${dayEvents.length} Kegiatan (Klik untuk lihat)` : 'Kosong')}
              >
                <span className={`text-sm md:text-base font-bold ${isRedDay ? 'text-red-600' : (isSelected ? 'text-blue-800' : 'text-slate-700')}`}>
                  {dateNum}
                </span>
                
                {hasEvent && (
                  <div className="absolute bottom-1.5 md:bottom-2 flex gap-1">
                    {dayEvents.slice(0, 3).map((_, idx) => (
                      <div key={idx} className={`w-1.5 h-1.5 md:w-2 md:h-2 rounded-full ${isSelected ? 'bg-blue-600' : 'bg-blue-400'}`}></div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="mt-6 flex flex-wrap gap-4 justify-end text-xs font-semibold text-slate-500">
          <span className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-blue-400"></div> Ada Kegiatan</span>
          <span className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full bg-red-500"></div> Hari Libur / Minggu</span>
          <span className="flex items-center gap-1.5"><div className="w-2.5 h-2.5 rounded-full ring-2 ring-amber-400"></div> Hari Ini</span>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/50 to-indigo-50/30 text-slate-800 font-sans pb-16">
      
      {/* HEADER UTAMA */}
      <header className="bg-gradient-to-r from-blue-900 via-blue-800 to-indigo-900 text-white shadow-xl md:sticky md:top-0 z-30 border-b-4 border-blue-600 print:hidden">
        <div className="max-w-6xl mx-auto px-4 py-3 md:px-6 md:py-5 flex flex-col md:flex-row justify-between items-center gap-3 md:gap-5">
          
          <div className="flex items-center gap-4">
            <div className="bg-white p-1.5 rounded-xl shadow-lg w-11 h-11 md:w-14 md:h-14 flex items-center justify-center overflow-hidden shrink-0 border-2 border-blue-300/30">
              <img 
                src="/Logo GKI-Hitam.png" 
                alt="Logo GKI Camar" 
                className="w-full h-full object-contain"
                onError={(e) => { 
                  e.target.style.display = 'none'; 
                  e.target.nextSibling.style.display = 'block'; 
                }}
              />
              <CalendarDays className="w-8 h-8 text-blue-800 hidden" />
            </div>
            <div>
              <h1 className="text-xl md:text-3xl font-black text-white">
                KALENDER GKI CAMAR
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <div className="flex items-center gap-3 bg-black/20 px-5 py-2.5 rounded-2xl border border-white/10 backdrop-blur-md shadow-inner">
                <div className="flex items-center gap-2">
                  {isAdmin ? (
                    <div className="bg-amber-400/20 p-1.5 rounded-full border border-amber-400/50">
                      <Shield className="w-4 h-4 text-amber-400 drop-shadow" />
                    </div>
                  ) : (
                    <div className="bg-blue-400/20 p-1.5 rounded-full border border-blue-400/50">
                      <Users className="w-4 h-4 text-blue-300 drop-shadow" />
                    </div>
                  )}
                  <div className="text-left">
                    <p className="text-xs font-bold text-white uppercase tracking-wide">{user.department}</p>
                    <p className="text-[10px] text-blue-200 font-medium">PIC: {user.name}</p>
                  </div>
                </div>

                <div className="w-px h-8 bg-white/20 mx-1"></div>

                <button
                  onClick={() => signOut(auth)}
                  className="flex items-center gap-1.5 bg-rose-600 hover:bg-rose-500 text-white px-3 py-1.5 rounded-xl text-xs font-bold shadow-lg transition transform active:scale-95"
                >
                  <LogOut className="w-3.5 h-3.5" /> Keluar
                </button>
              </div>
            ) : (
              <button 
                onClick={() => { setIsAuthOpen(true); setIsRegister(false); setAuthError(''); resetAuthForm(); }}
                className="flex items-center gap-2 bg-white text-blue-900 hover:bg-blue-50 px-6 py-3 rounded-2xl text-xs font-black uppercase tracking-wider shadow-xl transition transform active:scale-95"
              >
                <LogIn className="w-4 h-4 text-blue-700" /> Login Badan Pelayan
              </button>
            )}
          </div>
        </div>
      </header>

      {/* NAVIGATION TABS */}
      <div className="max-w-6xl mx-auto px-6 mt-8 mb-4 print:hidden">
        <div className="flex border-b-2 border-blue-200/50 gap-8 text-sm font-bold overflow-x-auto no-scrollbar">
          <button 
            onClick={() => setView('calendar')}
            className={`pb-4 flex items-center gap-2.5 border-b-4 transition whitespace-nowrap px-2 ${view === 'calendar' ? 'border-blue-700 text-blue-900' : 'border-transparent text-slate-500 hover:text-blue-800'}`}
          >
            <CalendarIcon className="w-5 h-5" /> Kalender
          </button>
          
          <button 
            onClick={() => setView('kanban')}
            className={`pb-4 flex items-center gap-2.5 border-b-4 transition whitespace-nowrap px-2 ${view === 'kanban' ? 'border-blue-700 text-blue-900' : 'border-transparent text-slate-500 hover:text-blue-800'}`}
          >
            <LayoutDashboard className="w-5 h-5" /> Tabel Kegiatan
          </button>

          <button
            onClick={() => setView('agenda')}
            className={`pb-4 flex items-center gap-2.5 border-b-4 transition whitespace-nowrap px-2 ${view === 'agenda' ? 'border-blue-700 text-blue-900' : 'border-transparent text-slate-500 hover:text-blue-800'}`}
          >
            <Newspaper className="w-5 h-5" /> Agenda Sepekan
          </button>

          {isAdmin && (
            <button 
              onClick={() => setView('settings')}
              className={`pb-4 flex items-center gap-2.5 border-b-4 transition whitespace-nowrap px-2 ${view === 'settings' ? 'border-blue-700 text-blue-900' : 'border-transparent text-slate-500 hover:text-blue-800'}`}
            >
              <Settings className="w-5 h-5" /> Pengaturan Admin
            </button>
          )}
        </div>
      </div>

      {/* MAIN CONTENT AREA */}
      <main className="max-w-6xl mx-auto px-6 print:m-0 print:p-0">
        
        {/* VIEW: KALENDAR GRID */}
        {view === 'calendar' && (
          <div className="space-y-2">
            {renderCalendar()}

            <div className="flex justify-between items-center bg-white/90 backdrop-blur-md p-6 rounded-3xl shadow-md border border-blue-100 flex-wrap gap-4 mt-8 mb-6 text-left print:hidden">
              <div className="flex-1 min-w-[250px]">
                <h2 className="text-xl font-black text-blue-950 uppercase tracking-wide">
                  {selectedDate ? `Agenda: ${formatDateID(selectedDate)}` : 'Daftar Agenda Kegiatan'}
                </h2>
                <p className="text-sm text-slate-500 font-medium mt-1">
                  {selectedDate ? 'Menampilkan jadwal di tanggal terpilih.' : 'Sistem deteksi bentrok ruangan real-time.'}
                </p>
                {hiddenPastCount > 0 && (
                  <p className="text-xs text-slate-400 font-semibold mt-1.5 flex items-center gap-1.5">
                    <CheckCircle className="w-3.5 h-3.5" />
                    {hiddenPastCount} kegiatan yang sudah selesai disembunyikan. Klik tanggalnya di kalender untuk melihat.
                  </p>
                )}
              </div>

              <div className="flex items-center gap-3">
                {selectedDate && (
                  <button
                    onClick={() => setSelectedDate(null)}
                    className="flex items-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm transition"
                  >
                    Tampilkan Semua
                  </button>
                )}

                {user ? (
                  <button
                    onClick={() => { resetEventForm(); setIsEventModalOpen(true); }}
                    className="flex items-center gap-2 bg-blue-700 hover:bg-blue-800 text-white px-5 py-2.5 rounded-xl text-xs font-bold shadow-lg shadow-blue-700/30 transition transform active:scale-95"
                  >
                    <Plus className="w-4 h-4" /> Buat Jadwal Baru
                  </button>
                ) : (
                  <div className="text-xs bg-amber-50 text-amber-800 border border-amber-200/80 px-4 py-3 rounded-xl shadow-sm flex items-center gap-2 font-semibold">
                    <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Silakan <b>Login</b> untuk mengelola jadwal.</span>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {displayEventsCalendar.length === 0 ? (
                <div className="col-span-full py-20 text-center text-slate-400 bg-white/50 rounded-3xl border-2 border-dashed border-blue-100">
                  <CalendarDays className="w-16 h-16 mx-auto mb-4 opacity-20 text-blue-800" />
                  <p className="text-base font-bold text-slate-500">
                    {selectedDate ? 'Tidak ada agenda di tanggal ini.' : 'Tidak ada agenda mendatang.'}
                  </p>
                  {!selectedDate && hiddenPastCount > 0 && (
                    <p className="text-xs text-slate-400 font-semibold mt-2">
                      Ada {hiddenPastCount} kegiatan yang sudah selesai. Klik tanggalnya di kalender untuk melihat.
                    </p>
                  )}
                </div>
              ) : (
                displayEventsCalendar.map((ev) => {
                  const past = isEventPast(ev.date, ev.endTime);
                  
                  return (
                    <div key={ev.id} className={`rounded-3xl p-6 shadow-md hover:shadow-xl hover:-translate-y-1 border flex flex-col justify-between transition-all duration-300 relative text-left
                      ${past ? 'bg-slate-50 border-slate-200 opacity-80' : 'bg-white border-blue-50'}
                    `}>
                      <div>
                        <div className="flex justify-between items-start gap-2 mb-4">
                          <span className={`text-xs font-black uppercase tracking-wide px-3.5 py-1.5 rounded-xl border shadow-sm
                            ${past ? 'bg-slate-200 text-slate-500 border-slate-300' : 'bg-blue-50 text-blue-800 border-blue-100/60'}
                          `}>
                            {ev.department}
                          </span>
                          
                          <div className="flex gap-1.5">
                            {/* Tombol Detail/Flyer */}
                            <button 
                              onClick={() => { setSelectedEvent(ev); setDetailModalOpen(true); }}
                              className="text-blue-500 hover:text-white bg-blue-50 hover:bg-blue-600 p-2 rounded-xl transition shadow-sm"
                              title="Lihat Detail & Flyer"
                            >
                              <Eye className="w-4 h-4" />
                            </button>

                            {(isAdmin || (user && user.department === ev.department)) && (
                              <>
                                <button 
                                  onClick={() => openEditModal(ev)}
                                  className="text-slate-400 hover:text-white bg-slate-50 hover:bg-blue-500 p-2 rounded-xl transition shadow-sm"
                                  title="Edit Jadwal"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                                <button 
                                  onClick={() => handleDeleteEvent(ev)}
                                  className="text-slate-400 hover:text-white bg-slate-50 hover:bg-rose-500 p-2 rounded-xl transition shadow-sm"
                                  title="Hapus Jadwal"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        <h3 className={`font-black text-lg mb-4 leading-tight ${past ? 'text-slate-500' : 'text-blue-950 drop-shadow-sm'}`}>
                          {ev.title}
                        </h3>
                        {ev.seriesId && (
                          <p className="-mt-2 mb-4 text-xs font-bold text-indigo-700 flex items-center gap-1.5">
                            <Repeat className="w-3.5 h-3.5" /> Jadwal rutin
                          </p>
                        )}
                        
                        <div className={`space-y-3 text-sm mb-5 p-4 rounded-2xl border ${past ? 'bg-slate-100/50 border-slate-200 text-slate-500' : 'text-slate-600 bg-slate-50/80 border-slate-100'}`}>
                          <div className="flex items-start gap-3">
                            <CalendarIcon className={`w-4 h-4 shrink-0 mt-0.5 ${past ? 'text-slate-400' : 'text-blue-600'}`} />
                            <span className="font-bold">{formatDateID(ev.date)}</span>
                          </div>
                          <div className="flex items-start gap-3">
                            <Clock className={`w-4 h-4 shrink-0 mt-0.5 ${past ? 'text-slate-400' : 'text-blue-600'}`} />
                            <span className="font-semibold">{ev.startTime} - {ev.endTime} WIB</span>
                          </div>
                          <div className="flex items-start gap-3">
                            <MapPin className={`w-4 h-4 shrink-0 mt-0.5 ${past ? 'text-slate-400' : 'text-blue-600'}`} />
                            <span className={`font-bold ${past ? 'text-slate-500' : 'text-blue-900'}`}>{ev.room}</span>
                          </div>
                        </div>

                        {ev.description && (
                          <div className={`p-4 rounded-2xl mb-5 border ${past ? 'bg-slate-100 border-slate-200' : 'bg-blue-50/50 border-blue-100/50'}`}>
                            <p className="text-sm whitespace-pre-wrap leading-relaxed font-medium line-clamp-3">
                              {ev.description}
                            </p>
                          </div>
                        )}
                      </div>

                      <div className="border-t-2 border-slate-100 pt-4 flex justify-between items-center text-xs font-semibold">
                        <span className="text-slate-400">PIC: <strong className="text-slate-700">{ev.pic}</strong></span>
                        {past ? (
                          <span className="flex items-center gap-1.5 text-slate-500 bg-slate-200 px-2.5 py-1 rounded-lg">
                            Selesai
                          </span>
                        ) : (
                          <span className="flex items-center gap-1.5 text-blue-700 bg-blue-100/50 px-2.5 py-1 rounded-lg">
                            <CheckCircle className="w-3.5 h-3.5" /> Terkonfirmasi
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* VIEW: TABEL KANBAN / LIST */}
        {view === 'kanban' && (
          <div className="bg-white rounded-3xl shadow-lg border border-blue-100 overflow-hidden">
            <div className="p-4 md:p-6 border-b-2 border-slate-100 bg-slate-50/50 text-left print:hidden">
              <div className="flex flex-col gap-4">
                <div>
                  <h2 className="text-xl font-black text-blue-950 uppercase tracking-wide">Daftar Jadwal Kegiatan GKI Camar</h2>
                  <p className="text-sm text-rose-600 font-semibold mt-1">
                    *Apabila ada kekeliruan dalam jadwal, mohon dapat diberitahukan kepada Majelis Jemaat.
                  </p>
                  {hiddenPastTableCount > 0 && (
                    <p className="text-xs text-slate-400 font-semibold mt-1.5 flex items-center gap-1.5">
                      <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                      {hiddenPastTableCount} kegiatan yang sudah selesai disembunyikan. Pilih rentang tanggal (Dari - S/D) untuk melihatnya.
                    </p>
                  )}
                </div>

                {/* Header Actions & Filters */}
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 bg-white border-2 border-slate-200 rounded-xl px-3 py-1.5 w-full sm:w-auto">
                    <label className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-500 uppercase">Dari:</span>
                      <input type="date" value={filterStartDate} onChange={(e) => setFilterStartDate(e.target.value)} className="text-xs font-bold text-slate-700 focus:outline-none bg-transparent"/>
                    </label>
                    <label className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-500 uppercase">S/D:</span>
                      <input type="date" value={filterEndDate} onChange={(e) => setFilterEndDate(e.target.value)} className="text-xs font-bold text-slate-700 focus:outline-none bg-transparent"/>
                    </label>
                  </div>

                  <div className="relative min-w-[180px] flex-1 sm:flex-none">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <Filter className="w-4 h-4 text-slate-400" />
                    </div>
                    <select
                      value={filterDept}
                      onChange={(e) => setFilterDept(e.target.value)}
                      className="w-full pl-9 pr-4 py-2.5 border-2 border-slate-200 rounded-xl text-sm font-bold text-slate-700 bg-white focus:outline-none focus:border-blue-500 focus:ring-0 cursor-pointer appearance-none"
                    >
                      <option value="Semua">Semua Badan Pelayan</option>
                      {departments.map((d, i) => (
                        <option key={i} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>

                  <button
                    onClick={handlePrint}
                    className="flex items-center gap-2 bg-slate-800 hover:bg-slate-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-md transition"
                    title="Cetak Mading / PDF"
                  >
                    <Printer className="w-4 h-4" /> Cetak
                  </button>

                  {user && (
                    <button
                      onClick={() => { resetEventForm(); setIsEventModalOpen(true); }}
                      className="flex items-center gap-2 bg-blue-700 hover:bg-blue-800 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-lg transition"
                    >
                      <Plus className="w-4 h-4" /> Jadwal Baru
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Tampilan Khusus Cetak Mading Header */}
            <div className="hidden print:block text-center p-6 pb-2">
              <h1 className="text-2xl font-black uppercase text-black">Jadwal Kegiatan GKI Camar</h1>
              {filterStartDate || filterEndDate ? (
                <p className="font-bold text-gray-700 text-sm mt-1">Periode: {formatDateID(filterStartDate)} - {formatDateID(filterEndDate)}</p>
              ) : null}
            </div>

            {/* Tampilan HP: daftar ringkas, karena tabel lebar sulit dibaca di layar kecil */}
            <div className="md:hidden print:hidden divide-y divide-slate-100">
              {displayEventsTable.length === 0 ? (
                <p className="p-8 text-center font-bold text-slate-400 text-sm">{tableEmptyText}</p>
              ) : displayEventsTable.map((ev) => {
                const past = isEventPast(ev.date, ev.endTime);
                const canEdit = isAdmin || (user && user.department === ev.department);
                return (
                  <div key={ev.id} className={`p-4 flex gap-3 items-start text-left ${past ? 'bg-slate-50/70 opacity-80' : ''}`}>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-slate-500">{formatDateID(ev.date)} · <span className="text-blue-600">{ev.startTime} - {ev.endTime} WIB</span></p>
                      <p className="font-black text-blue-950 text-sm mt-1 leading-snug">
                        {ev.title}{ev.seriesId && <Repeat className="inline w-3.5 h-3.5 ml-1.5 text-indigo-500 align-[-2px]" />}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1.5 text-xs">
                        <span className="bg-blue-100 text-blue-800 px-2 py-0.5 rounded-md font-bold">{ev.department}</span>
                        <span className="font-semibold text-slate-600">{ev.room}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1">PIC: <b className="text-slate-600">{ev.pic}</b> · {past ? 'Selesai' : 'Terkonfirmasi'}</p>
                    </div>
                    <div className="flex flex-col gap-1.5 shrink-0">
                      <button onClick={() => { setSelectedEvent(ev); setDetailModalOpen(true); }} className="text-slate-400 hover:text-blue-600 p-2 rounded-xl bg-white border border-slate-200" title="Lihat Detail / Flyer">
                        <Eye className="w-4 h-4" />
                      </button>
                      {canEdit && (
                        <button onClick={() => openEditModal(ev)} className="text-slate-400 hover:text-blue-600 p-2 rounded-xl bg-white border border-slate-200" title="Edit">
                          <Edit2 className="w-4 h-4" />
                        </button>
                      )}
                      {canEdit && (
                        <button onClick={() => handleDeleteEvent(ev)} className="text-slate-400 hover:text-rose-600 p-2 rounded-xl bg-white border border-slate-200" title="Hapus">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="hidden md:block print:block overflow-auto max-h-[65vh] print:max-h-none print:overflow-visible">
              <table className="w-full text-left text-sm border-collapse">
                <thead className="bg-slate-100 text-slate-600 uppercase font-black tracking-wider border-b-2 border-slate-200 sticky top-0 z-10 print:bg-white print:text-black print:border-b-4 print:border-black print:static">
                  <tr>
                    <th className="p-2.5">Tanggal & Waktu</th>
                    <th className="p-2.5">Nama Kegiatan</th>
                    <th className="p-2.5">Badan Pelayan</th>
                    <th className="p-2.5">Ruangan</th>
                    <th className="p-2.5">PIC / Status</th>
                    <th className="p-2.5 text-right print:hidden">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 print:divide-gray-300">
                  {displayEventsTable.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="p-10 text-center font-bold text-slate-400 text-base print:text-black">
                        {tableEmptyText}
                      </td>
                    </tr>
                  ) : (
                    displayEventsTable.map((ev) => {
                      const past = isEventPast(ev.date, ev.endTime);
                      return (
                        <tr key={ev.id} className={`transition ${past ? 'bg-slate-50/50 grayscale-[30%] print:grayscale-0 print:opacity-60' : 'hover:bg-blue-50/50'}`}>
                          <td className="p-2.5 font-bold text-slate-800 whitespace-nowrap print:text-black">
                            {formatDateID(ev.date)}<br/>
                            <span className="text-blue-600 font-semibold print:text-gray-800">{ev.startTime} - {ev.endTime} WIB</span>
                          </td>
                          <td className="p-2.5 font-black text-blue-950 text-sm print:text-black">
                            {ev.title}{ev.seriesId && <Repeat className="inline w-3.5 h-3.5 ml-1.5 text-indigo-500 align-[-2px] print:hidden" />}
                          </td>
                          <td className="p-2.5"><span className="bg-blue-100 text-blue-800 px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap print:bg-transparent print:border print:border-black print:text-black">{ev.department}</span></td>
                          <td className="p-2.5 font-bold text-slate-700 print:text-black">{ev.room}</td>
                          <td className="p-2.5">
                            <span className="font-semibold text-slate-600 print:text-black">{ev.pic}</span><br/>
                            {past ? (
                              <span className="text-[10px] uppercase font-bold text-slate-400 print:text-gray-500">Selesai</span>
                            ) : (
                              <span className="text-[10px] uppercase font-bold text-blue-600 print:text-black">Terkonfirmasi</span>
                            )}
                          </td>
                          <td className="p-2.5 text-right whitespace-nowrap print:hidden">
                            <div className="flex justify-end gap-1.5">
                              <button
                                onClick={() => { setSelectedEvent(ev); setDetailModalOpen(true); }}
                                className="text-slate-400 hover:text-blue-600 hover:bg-blue-100 p-2 rounded-xl transition shadow-sm bg-white border border-slate-200"
                                title="Lihat Detail / Flyer"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              {(isAdmin || (user && user.department === ev.department)) && (
                                <>
                                  <button
                                    onClick={() => openEditModal(ev)}
                                    className="text-slate-400 hover:text-blue-600 hover:bg-blue-100 p-2 rounded-xl transition shadow-sm bg-white border border-slate-200"
                                    title="Edit"
                                  >
                                    <Edit2 className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteEvent(ev)}
                                    className="text-slate-400 hover:text-rose-600 hover:bg-rose-100 p-2 rounded-xl transition shadow-sm bg-white border border-slate-200"
                                    title="Hapus"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* VIEW: AGENDA SEPEKAN (format warta cetak) */}
        {view === 'agenda' && (
          <div className="space-y-4">
            <div className="bg-white rounded-3xl shadow-md border border-blue-100 p-4 md:p-6 text-left print:hidden">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-black text-blue-950 uppercase tracking-wide">Agenda Sepekan (Format Warta)</h2>
                  <p className="text-sm text-slate-500 font-semibold mt-1">
                    {formatDateID(agendaWeek.start)} – {formatDateID(agendaWeek.end)} · {agendaGroups.reduce((n, g) => n + g.events.length, 0)} kegiatan
                  </p>
                  <p className="text-xs text-slate-400 font-medium mt-1">Tempat/ruangan tampil di bawah nama kegiatan. Kolom Pembicara/Koordinator diambil dari isian jadwal; jika kosong memakai nama Badan Pelayan.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button onClick={() => setAgendaDate(addDaysStr(agendaWeek.start, -7))} className="p-2.5 bg-slate-50 hover:bg-blue-600 hover:text-white rounded-xl text-slate-600 transition border border-slate-200" title="Pekan sebelumnya">
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <input
                    type="date"
                    value={agendaDate}
                    onChange={(e) => e.target.value && setAgendaDate(e.target.value)}
                    className="border-2 border-slate-200 rounded-xl px-3 py-2 text-sm font-bold text-slate-700 focus:outline-none focus:border-blue-500"
                  />
                  <button onClick={() => setAgendaDate(addDaysStr(agendaWeek.start, 7))} className="p-2.5 bg-slate-50 hover:bg-blue-600 hover:text-white rounded-xl text-slate-600 transition border border-slate-200" title="Pekan berikutnya">
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    onClick={handleCopyAgenda}
                    disabled={agendaGroups.length === 0}
                    className="flex items-center gap-2 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-md transition"
                  >
                    <Copy className="w-4 h-4" /> Salin ke Word
                  </button>
                  <button onClick={handlePrint} className="flex items-center gap-2 bg-slate-800 hover:bg-slate-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-md transition">
                    <Printer className="w-4 h-4" /> Cetak / PDF
                  </button>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-3xl shadow-md border border-blue-100 p-3 md:p-8 overflow-x-auto print:shadow-none print:border-0 print:p-0 print:rounded-none">
              {agendaGroups.length === 0 ? (
                <p className="text-center text-slate-400 font-bold py-12">Belum ada kegiatan pada pekan ini.</p>
              ) : (
                <div className="min-w-[560px]" dangerouslySetInnerHTML={{ __html: agendaHtml }} />
              )}
            </div>
          </div>
        )}

        {/* VIEW: SETTINGS (ADMIN ONLY) */}
        {view === 'settings' && isAdmin && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 print:hidden">
            {/* Kelola Badan Pelayan */}
            <div className="bg-white rounded-3xl shadow-md border border-blue-100 p-6 md:p-8 text-left">
              <h2 className="text-lg font-black text-blue-950 mb-6 flex items-center gap-3 uppercase tracking-wide">
                <Users className="w-6 h-6 text-blue-600" /> Kelola Badan Pelayan
              </h2>
              <div className="space-y-3 mb-6 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                {departments.map((dept, idx) => (
                  <div key={dept} className="flex justify-between items-center bg-slate-50 px-4 py-3 rounded-2xl text-sm border border-slate-200/60">
                    {editingDeptIdx === idx ? (
                      <div className="flex items-center gap-2 w-full">
                        <input
                          type="text"
                          value={editDeptValue}
                          onChange={(e) => setEditDeptValue(e.target.value)}
                          className="flex-1 min-w-0 border-2 border-blue-300 rounded-xl p-2 text-sm font-bold text-slate-800 focus:outline-none focus:border-blue-600"
                        />
                        <button onClick={() => handleRenameDepartment(idx)} className="text-white bg-blue-600 hover:bg-blue-700 p-2 rounded-xl shadow-sm"><Check className="w-4 h-4" /></button>
                        <button onClick={() => setEditingDeptIdx(null)} className="text-slate-500 bg-slate-200 hover:bg-slate-300 p-2 rounded-xl shadow-sm"><X className="w-4 h-4" /></button>
                      </div>
                    ) : (
                      <>
                        <span className="font-bold text-slate-700">{dept}</span>
                        {dept !== "Majelis Jemaat" && (
                          <div className="flex gap-2">
                            <button onClick={() => { setEditingDeptIdx(idx); setEditDeptValue(dept); }} className="text-slate-400 hover:text-blue-600 p-1.5 transition" title="Edit">
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button onClick={() => handleDeleteDepartment(idx)} className="text-slate-400 hover:text-rose-600 p-1.5 transition" title="Hapus">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
              <div className="flex gap-3">
                <input
                  type="text"
                  placeholder="Ketik Nama Baru..."
                  value={newDeptInput}
                  onChange={(e) => setNewDeptInput(e.target.value)}
                  className="flex-1 min-w-0 border-2 border-slate-200 rounded-xl px-4 py-3 text-sm font-semibold focus:outline-none focus:border-blue-500"
                />
                <button onClick={handleAddDepartment} className="bg-blue-700 text-white px-6 py-3 rounded-xl text-sm font-bold hover:bg-blue-800 transition shadow-lg">
                  Tambah
                </button>
              </div>
              <p className="text-xs text-slate-400 mt-3 font-medium">*Tersimpan untuk semua pengguna. Mengganti nama juga memperbarui akun & jadwal yang terkait.</p>
            </div>

            {/* Kelola Ruangan */}
            <div className="bg-white rounded-3xl shadow-md border border-blue-100 p-6 md:p-8 text-left">
              <h2 className="text-lg font-black text-blue-950 mb-6 flex items-center gap-3 uppercase tracking-wide">
                <MapPin className="w-6 h-6 text-blue-600" /> Kelola Ruangan
              </h2>
              <div className="space-y-3 mb-6 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                {rooms.map((room, idx) => (
                  <div key={room} className="flex justify-between items-center bg-slate-50 px-4 py-3 rounded-2xl text-sm border border-slate-200/60">
                    {editingRoomIdx === idx ? (
                      <div className="flex items-center gap-2 w-full">
                        <input
                          type="text"
                          value={editRoomValue}
                          onChange={(e) => setEditRoomValue(e.target.value)}
                          className="flex-1 min-w-0 border-2 border-blue-300 rounded-xl p-2 text-sm font-bold text-slate-800 focus:outline-none focus:border-blue-600"
                        />
                        <button onClick={() => handleRenameRoom(idx)} className="text-white bg-blue-600 hover:bg-blue-700 p-2 rounded-xl shadow-sm"><Check className="w-4 h-4" /></button>
                        <button onClick={() => setEditingRoomIdx(null)} className="text-slate-500 bg-slate-200 hover:bg-slate-300 p-2 rounded-xl shadow-sm"><X className="w-4 h-4" /></button>
                      </div>
                    ) : (
                      <>
                        <span className="font-bold text-slate-700">{room}</span>
                        {room !== "Di luar gereja" && (
                          <div className="flex gap-2">
                            <button onClick={() => { setEditingRoomIdx(idx); setEditRoomValue(room); }} className="text-slate-400 hover:text-blue-600 p-1.5 transition" title="Edit">
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button onClick={() => handleDeleteRoom(idx)} className="text-slate-400 hover:text-rose-600 p-1.5 transition" title="Hapus">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
              <div className="flex gap-3">
                <input
                  type="text"
                  placeholder="Ketik Ruangan Baru..."
                  value={newRoomInput}
                  onChange={(e) => setNewRoomInput(e.target.value)}
                  className="flex-1 min-w-0 border-2 border-slate-200 rounded-xl px-4 py-3 text-sm font-semibold focus:outline-none focus:border-blue-500"
                />
                <button onClick={handleAddRoom} className="bg-blue-700 text-white px-6 py-3 rounded-xl text-sm font-bold hover:bg-blue-800 transition shadow-lg">
                  Tambah
                </button>
              </div>
              <p className="text-xs text-slate-400 mt-3 font-medium">*Tersimpan untuk semua pengguna. Mengganti nama juga memperbarui akun & jadwal yang terkait.</p>
            </div>

            {/* Kelola Akun (PIC) - Khusus Majelis Jemaat */}
            <div className="bg-white rounded-3xl shadow-md border border-blue-100 p-8 text-left md:col-span-2">
              <div className="flex flex-col md:flex-row justify-between md:items-center gap-4 mb-6">
                <h2 className="text-lg font-black text-blue-950 flex items-center gap-3 uppercase tracking-wide">
                  <Shield className="w-6 h-6 text-blue-600" /> Kelola Akun (PIC)
                </h2>
                <input
                  type="text"
                  placeholder="Cari nama PIC / Badan Pelayan..."
                  value={accountSearch}
                  onChange={(e) => setAccountSearch(e.target.value)}
                  className="w-full md:w-72 border-2 border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-slate-500 uppercase font-black tracking-wider border-b-2 border-slate-200">
                    <tr>
                      <th className="p-3">Nama PIC</th>
                      <th className="p-3">Badan Pelayan</th>
                      <th className="p-3">Email</th>
                      <th className="p-3">Role</th>
                      <th className="p-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {displayAccounts.length === 0 ? (
                      <tr>
                        <td colSpan="5" className="p-8 text-center font-bold text-slate-400">
                          {accountSearch ? 'Akun tidak ditemukan.' : 'Belum ada akun terdaftar.'}
                        </td>
                      </tr>
                    ) : (
                      displayAccounts.map((acc) => (
                        <tr key={acc.id} className="hover:bg-blue-50/40 transition">
                          {editingAccountId === acc.id ? (
                            <>
                              <td className="p-3">
                                <input
                                  type="text"
                                  value={editAccountName}
                                  onChange={(e) => setEditAccountName(e.target.value)}
                                  className="w-full border-2 border-blue-300 rounded-xl px-3 py-2 text-sm font-bold text-slate-800 focus:outline-none focus:border-blue-600"
                                />
                              </td>
                              <td className="p-3">
                                <select
                                  value={editAccountDept}
                                  onChange={(e) => setEditAccountDept(e.target.value)}
                                  className="w-full border-2 border-blue-300 rounded-xl px-3 py-2 text-sm font-bold text-slate-800 focus:outline-none focus:border-blue-600"
                                >
                                  {departments.map((d, i) => (
                                    <option key={i} value={d}>{d}</option>
                                  ))}
                                </select>
                              </td>
                              <td className="p-3 text-xs font-semibold text-slate-500">{acc.email}</td>
                              <td className="p-3 text-xs font-bold text-slate-400 uppercase">
                                {editAccountDept === "Majelis Jemaat" ? "Admin" : "Member"}
                              </td>
                              <td className="p-3 text-right">
                                <div className="flex justify-end gap-2">
                                  <button
                                    onClick={() => handleSaveAccount(acc.id)}
                                    className="text-white bg-blue-600 hover:bg-blue-700 p-2 rounded-xl shadow-sm"
                                    title="Simpan"
                                  >
                                    <Check className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={cancelEditAccount}
                                    className="text-slate-500 bg-slate-200 hover:bg-slate-300 p-2 rounded-xl shadow-sm"
                                    title="Batal"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </>
                          ) : (
                            <>
                              <td className="p-3 font-bold text-slate-700">{acc.name}</td>
                              <td className="p-3">
                                <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap">
                                  {acc.department}
                                </span>
                              </td>
                              <td className="p-3 text-xs font-semibold text-slate-500">{acc.email}</td>
                              <td className="p-3">
                                {acc.role === 'admin' ? (
                                  <span className="flex items-center gap-1.5 text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg text-xs font-bold w-fit">
                                    <Shield className="w-3.5 h-3.5" /> Admin
                                  </span>
                                ) : (
                                  <span className="flex items-center gap-1.5 text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg text-xs font-bold w-fit">
                                    <Users className="w-3.5 h-3.5" /> Member
                                  </span>
                                )}
                              </td>
                              <td className="p-3 text-right">
                                <div className="flex justify-end gap-2">
                                  <button
                                    onClick={() => handleSendResetPassword(acc)}
                                    className="text-slate-400 hover:text-amber-600 hover:bg-amber-100 p-2 rounded-xl transition shadow-sm bg-white border border-slate-200"
                                    title="Kirim Email Reset Password"
                                  >
                                    <KeyRound className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => openEditAccount(acc)}
                                    className="text-slate-400 hover:text-blue-600 hover:bg-blue-100 p-2 rounded-xl transition shadow-sm bg-white border border-slate-200"
                                    title="Edit Akun"
                                  >
                                    <Edit2 className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteAccount(acc)}
                                    className="text-slate-400 hover:text-rose-600 hover:bg-rose-100 p-2 rounded-xl transition shadow-sm bg-white border border-slate-200"
                                    title="Hapus Akun"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-slate-400 mt-4 font-medium">*Mengubah Badan Pelayan menjadi "Majelis Jemaat" otomatis menjadikan akun tersebut Admin.</p>
            </div>
          </div>
        )}
      </main>

      {/* MODAL AUTH */}
      {isAuthOpen && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full p-8 border border-blue-100 animate-in fade-in zoom-in duration-200 text-left">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-black text-blue-950 text-lg uppercase tracking-wide">
                {isRegister ? 'Pendaftaran Akun' : 'Login Sistem'}
              </h3>
              <button onClick={() => setIsAuthOpen(false)} className="text-slate-400 hover:text-slate-800 bg-slate-100 p-2 rounded-full font-bold">✕</button>
            </div>

            {authError && (
              <div className="mb-6 bg-rose-50 border-2 border-rose-200 text-rose-700 p-4 rounded-2xl text-sm flex items-center gap-3 shadow-sm font-semibold leading-snug">
                <AlertCircle className="w-6 h-6 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            {authInfo && (
              <div className="mb-6 bg-emerald-50 border-2 border-emerald-200 text-emerald-700 p-4 rounded-2xl text-sm flex items-center gap-3 shadow-sm font-semibold leading-snug">
                <CheckCircle className="w-6 h-6 shrink-0" />
                <span>{authInfo}</span>
              </div>
            )}

            <form onSubmit={handleLoginRegister} className="space-y-4">
              <div>
                <label className="block text-xs font-black text-slate-500 mb-2 uppercase tracking-wider">Badan Pelayan</label>
                <select
                  value={authDept}
                  onChange={(e) => setAuthDept(e.target.value)}
                  className="w-full border-2 border-slate-200 rounded-2xl p-3.5 text-sm focus:border-blue-600 focus:outline-none bg-slate-50/50 font-bold text-slate-700"
                >
                  {departments.map((d, i) => (
                    <option key={i} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              {isRegister && (
                <div>
                  <label className="block text-xs font-black text-slate-500 mb-2 uppercase tracking-wider">Nama PIC</label>
                  <input
                    type="text"
                    placeholder="Contoh: Bpk. Budi"
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    className="w-full border-2 border-slate-200 rounded-2xl p-3.5 text-sm focus:border-blue-600 focus:outline-none bg-slate-50/50 font-bold text-slate-700"
                    required
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-black text-slate-500 mb-2 uppercase tracking-wider">Email</label>
                <input
                  type="email"
                  placeholder="nama@email.com"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  className="w-full border-2 border-slate-200 rounded-2xl p-3.5 text-sm focus:border-blue-600 focus:outline-none bg-slate-50/50 font-bold text-slate-700"
                  required
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-xs font-black text-slate-500 uppercase tracking-wider">Password</label>
                  {!isRegister && (
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      className="text-xs font-bold text-blue-600 hover:underline"
                    >
                      Lupa Password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showAuthPass ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={authPass}
                    onChange={(e) => setAuthPass(e.target.value)}
                    className="w-full border-2 border-slate-200 rounded-2xl p-3.5 pr-12 text-sm focus:border-blue-600 focus:outline-none bg-slate-50/50 font-bold text-slate-700"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowAuthPass(!showAuthPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-600 p-1"
                    title={showAuthPass ? 'Sembunyikan Password' : 'Lihat Password'}
                  >
                    {showAuthPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2 pb-2">
                <input
                  type="checkbox"
                  id="regToggle"
                  checked={isRegister}
                  onChange={(e) => { setIsRegister(e.target.checked); setAuthError(''); setAuthInfo(''); }}
                  className="rounded text-blue-700 focus:ring-blue-600 w-5 h-5 cursor-pointer border-slate-300"
                />
                <label htmlFor="regToggle" className="text-sm text-slate-600 select-none cursor-pointer font-bold">
                  Buat akun baru (Jika belum terdaftar)
                </label>
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="w-full bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-black uppercase tracking-wider py-4 rounded-2xl text-sm shadow-xl shadow-blue-700/30 transition mt-2"
              >
                {authLoading ? 'Memproses...' : (isRegister ? 'Daftar Akun Baru' : 'Masuk (Login)')}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL FORM JADWAL (BUAT & EDIT) */}
      {isEventModalOpen && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-md z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full p-8 border border-blue-100 my-8 text-left">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-black text-blue-950 text-lg uppercase tracking-wide">
                {editingEventId ? 'Edit Jadwal Kegiatan' : 'Form Pembuatan Jadwal'}
              </h3>
              <button onClick={() => { setIsEventModalOpen(false); resetEventForm(); }} className="text-slate-400 hover:text-slate-800 bg-slate-100 p-2 rounded-full font-bold">✕</button>
            </div>

            {conflictWarning && (
              <div className="mb-6 bg-amber-50 border-2 border-amber-200 text-amber-800 p-4 rounded-2xl text-sm flex items-start gap-3 shadow-sm font-semibold leading-snug">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
                <span>{conflictWarning}</span>
              </div>
            )}

            <form onSubmit={handleSaveEvent} className="space-y-4">
              <div>
                <label className="block text-xs font-black text-slate-500 mb-2 uppercase tracking-wider">Nama Kegiatan</label>
                <input 
                  type="text" 
                  placeholder="Contoh: Rapat Koordinasi..." 
                  value={eventTitle}
                  onChange={(e) => setEventTitle(e.target.value)}
                  className="w-full border-2 border-slate-200 rounded-2xl p-3.5 text-sm focus:border-blue-600 focus:outline-none bg-slate-50/50 font-bold text-slate-700"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-black text-slate-500 mb-2 uppercase tracking-wider">Tanggal</label>
                  <input 
                    type="date" 
                    value={eventDate}
                    onChange={(e) => { setEventDate(e.target.value); if (repeatFreq !== 'none' && !repeatUntil && e.target.value) setRepeatUntil(addMonthsStr(e.target.value, 3)); }}
                    disabled={!!editingEventId && editScope === 'series'}
                    className="w-full border-2 border-slate-200 rounded-2xl p-3.5 text-sm focus:border-blue-600 focus:outline-none bg-slate-50/50 font-bold text-slate-700"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-black text-slate-500 mb-2 uppercase tracking-wider">Pilih Ruangan</label>
                  <select 
                    value={eventRoom}
                    onChange={(e) => setEventRoom(e.target.value)}
                    className="w-full border-2 border-slate-200 rounded-2xl p-3.5 text-sm focus:border-blue-600 focus:outline-none bg-slate-50/50 font-bold text-slate-700"
                  >
                    {rooms.map((r, i) => (
                      <option key={i} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-black text-slate-500 mb-2 uppercase tracking-wider">Jam Mulai</label>
                  <input 
                    type="time" 
                    value={eventStartTime}
                    onChange={(e) => setEventStartTime(e.target.value)}
                    className="w-full border-2 border-slate-200 rounded-2xl p-3.5 text-sm focus:border-blue-600 focus:outline-none bg-slate-50/50 font-bold text-slate-700"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-black text-slate-500 mb-2 uppercase tracking-wider">Jam Selesai</label>
                  <input 
                    type="time" 
                    value={eventEndTime}
                    onChange={(e) => setEventEndTime(e.target.value)}
                    className="w-full border-2 border-slate-200 rounded-2xl p-3.5 text-sm focus:border-blue-600 focus:outline-none bg-slate-50/50 font-bold text-slate-700"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-black text-slate-500 mb-2 uppercase tracking-wider">Pembicara / Koordinator / Pendamping (Opsional)</label>
                <input
                  type="text"
                  placeholder="Contoh: Pdt. ... / Pengurus Wil 2"
                  value={eventSpeaker}
                  onChange={(e) => setEventSpeaker(e.target.value)}
                  className="w-full border-2 border-slate-200 rounded-2xl p-3.5 text-sm focus:border-blue-600 focus:outline-none bg-slate-50/50 font-bold text-slate-700"
                />
                <p className="text-xs text-slate-400 mt-2 font-medium">*Untuk kolom Pembicara/Koordinator di Agenda Sepekan (warta). Kosong = nama Badan Pelayan.</p>
              </div>

              {/* Jadwal berulang (hanya saat membuat jadwal baru) */}
              {!editingEventId && (
                <div className="bg-indigo-50/50 border-2 border-indigo-100 rounded-2xl p-4 space-y-3">
                  <p className="flex items-center gap-2 text-xs font-black text-indigo-900 uppercase tracking-wider">
                    <Repeat className="w-4 h-4" /> Ulangi Jadwal (Opsional)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <select
                      value={repeatFreq}
                      onChange={(e) => handleRepeatFreqChange(e.target.value)}
                      className="w-full border-2 border-slate-200 rounded-xl p-3 text-sm font-bold text-slate-700 bg-white focus:border-blue-600 focus:outline-none"
                    >
                      <option value="none">Tidak berulang (sekali saja)</option>
                      <option value="weekly">Setiap minggu</option>
                      <option value="biweekly">Setiap 2 minggu</option>
                      <option value="monthly">Setiap bulan (mis. Minggu pertama)</option>
                    </select>
                    {repeatFreq !== 'none' && (
                      <label className="flex items-center gap-2 border-2 border-slate-200 rounded-xl px-3 bg-white">
                        <span className="text-xs font-bold text-slate-500 uppercase whitespace-nowrap">Sampai:</span>
                        <input
                          type="date"
                          value={repeatUntil}
                          min={eventDate || undefined}
                          onChange={(e) => setRepeatUntil(e.target.value)}
                          className="w-full min-w-0 py-3 text-sm font-bold text-slate-700 bg-transparent focus:outline-none"
                        />
                      </label>
                    )}
                  </div>
                  {repeatFreq !== 'none' && !eventDate && (
                    <p className="text-xs font-semibold text-indigo-900">Isi tanggal mulai di atas terlebih dahulu.</p>
                  )}
                  {repeatPreview && (
                    <p className="text-xs font-semibold text-indigo-900 leading-relaxed">
                      {repeatPreview.length > 0 ? (
                        <>{describeRecurrence(repeatFreq, eventDate)}: akan dibuat <b>{repeatPreview.length} jadwal</b> ({formatDateID(repeatPreview[0])} s/d {formatDateID(repeatPreview[repeatPreview.length - 1])}){repeatPreview.length >= MAX_REPEAT ? `, maksimal ${MAX_REPEAT} jadwal per seri` : ''}.</>
                      ) : 'Tidak ada tanggal yang cocok dalam rentang ini.'}
                    </p>
                  )}
                </div>
              )}

              {/* Edit jadwal rutin: satu tanggal saja atau seri berikutnya */}
              {editingEventId && editingSeriesCount > 1 && (
                <div className="bg-indigo-50/50 border-2 border-indigo-100 rounded-2xl p-4">
                  <p className="flex items-center gap-2 text-xs font-black text-indigo-900 uppercase tracking-wider mb-2">
                    <Repeat className="w-4 h-4" /> Jadwal rutin: terapkan perubahan ke
                  </p>
                  <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 py-1 cursor-pointer">
                    <input type="radio" name="editScope" checked={editScope === 'single'} onChange={() => setEditScope('single')} className="w-4 h-4" />
                    Jadwal ini saja
                  </label>
                  <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 py-1 cursor-pointer">
                    <input type="radio" name="editScope" checked={editScope === 'series'} onChange={() => { setEditScope('series'); if (editingEvent) setEventDate(editingEvent.date); }} className="w-4 h-4" />
                    Jadwal ini &amp; {editingSeriesCount - 1} jadwal berikutnya
                  </label>
                  {editScope === 'series' && (
                    <p className="text-xs text-slate-500 mt-1">Tanggal masing-masing jadwal tidak berubah. Flyer hanya untuk jadwal ini.</p>
                  )}
                </div>
              )}

              {/* Upload Flyer/Poster */}
              {(editingEventId || repeatFreq === 'none') ? (
                <div>
                  <label className="block text-xs font-black text-slate-500 mb-2 uppercase tracking-wider">Upload Flyer / Poster (Opsional)</label>
                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 bg-blue-50 text-blue-700 border-2 border-blue-200 px-4 py-3 rounded-xl cursor-pointer hover:bg-blue-100 transition font-bold text-sm">
                      <ImageIcon className="w-4 h-4" /> Pilih Gambar...
                      <input type="file" accept="image/*" onChange={handleFlyerUpload} className="hidden" />
                    </label>
                    {eventFlyer && (
                      <div className="flex items-center gap-2">
                        <div className="w-12 h-12 rounded-lg overflow-hidden border-2 border-slate-200">
                          <img src={eventFlyer} alt="Flyer Preview" className="w-full h-full object-cover" />
                        </div>
                        <button type="button" onClick={() => setEventFlyer(null)} className="text-rose-500 text-xs font-bold hover:underline">Hapus</button>
                      </div>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-2 font-medium">*Poster akan dikompresi otomatis (Maksimal 2MB).</p>
                </div>
              ) : (
                <p className="text-xs text-slate-500 font-medium bg-slate-50 border border-slate-200 rounded-xl p-3">
                  Flyer tidak ikut disimpan pada jadwal rutin supaya aplikasi tetap ringan. Setelah tersimpan, flyer bisa ditambahkan per tanggal lewat tombol Edit.
                </p>
              )}

              <div>
                <label className="block text-xs font-black text-slate-500 mb-2 uppercase tracking-wider">Catatan Tambahan (Bisa multi baris)</label>
                <textarea 
                  rows="3"
                  placeholder="Keterangan acara / Info konsumsi dll..." 
                  value={eventDesc}
                  onChange={(e) => setEventDesc(e.target.value)}
                  className="w-full border-2 border-slate-200 rounded-2xl p-3.5 text-sm focus:border-blue-600 focus:outline-none bg-slate-50/50 font-medium text-slate-700 resize-y"
                />
              </div>

              <button 
                type="submit" 
                disabled={savingEvent}
                className="w-full bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-black uppercase tracking-wider py-4 rounded-2xl text-sm shadow-xl shadow-blue-700/30 transition mt-4"
              >
                {savingEvent ? 'Menyimpan...' : editingEventId ? 'Simpan Perubahan Jadwal' : repeatFreq !== 'none' ? (confirmedSkipKey && confirmedSkipKey === currentRepeatKey ? 'Simpan & Lewati Tanggal Bentrok' : 'Simpan Jadwal Rutin') : 'Simpan & Cek Konflik'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* DIALOG HAPUS JADWAL RUTIN */}
      {seriesDeleteTarget && (() => {
        const following = events.filter(x => x.seriesId === seriesDeleteTarget.seriesId && x.date >= seriesDeleteTarget.date);
        return (
          <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-md z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full p-6 md:p-8 border border-blue-100 text-left">
              <h3 className="font-black text-blue-950 text-lg uppercase tracking-wide mb-2 flex items-center gap-2">
                <Repeat className="w-5 h-5 text-indigo-600" /> Hapus Jadwal Rutin
              </h3>
              <p className="text-sm text-slate-600 mb-6 leading-relaxed">
                <b>{seriesDeleteTarget.title}</b> ({formatDateID(seriesDeleteTarget.date)}) adalah bagian dari jadwal rutin. Mana yang ingin dihapus?
              </p>
              <div className="space-y-2">
                <button onClick={() => { deleteEvents([seriesDeleteTarget]); setSeriesDeleteTarget(null); }} className="w-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold py-3 rounded-xl text-sm transition">
                  Hanya jadwal ini
                </button>
                <button onClick={() => { deleteEvents(following); setSeriesDeleteTarget(null); }} className="w-full bg-rose-600 hover:bg-rose-500 text-white font-bold py-3 rounded-xl text-sm transition">
                  Jadwal ini &amp; {following.length - 1} jadwal berikutnya
                </button>
                <button onClick={() => setSeriesDeleteTarget(null)} className="w-full text-slate-500 hover:text-slate-800 font-bold py-2 text-sm">
                  Batal
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL LIHAT DETAIL & FLYER */}
      {detailModalOpen && selectedEvent && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col text-left border border-slate-200 overflow-hidden">
            {/* Header Modal - terkunci di atas, tidak ikut scroll */}
            <div className="bg-slate-50 p-6 flex justify-between items-center border-b border-slate-200 shrink-0">
              <h3 className="font-black text-blue-950 text-lg uppercase tracking-wide">Detail Kegiatan</h3>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => handleShareEvent(selectedEvent)}
                  className="flex items-center gap-1.5 text-blue-600 hover:text-white bg-white hover:bg-blue-600 shadow-sm px-3 py-2 rounded-full font-bold text-xs transition border border-blue-200"
                  title="Bagikan Kegiatan Ini"
                >
                  <Share2 className="w-3.5 h-3.5" /> Bagikan
                </button>
                <button onClick={() => { setDetailModalOpen(false); setSelectedEvent(null); }} className="text-slate-400 hover:text-rose-500 bg-white shadow-sm p-2 rounded-full font-bold transition">✕</button>
              </div>
            </div>
            
            {/* Konten - area yang bisa discroll */}
            <div className="p-6 md:p-8 overflow-y-auto">
              <div className="flex justify-between items-start mb-4">
                <span className="bg-blue-100 text-blue-800 px-3.5 py-1.5 rounded-xl text-xs font-black uppercase tracking-wide">
                  {selectedEvent.department}
                </span>
                {isEventPast(selectedEvent.date, selectedEvent.endTime) && (
                  <span className="bg-slate-200 text-slate-500 px-3.5 py-1.5 rounded-xl text-xs font-black uppercase tracking-wide">
                    Telah Selesai
                  </span>
                )}
              </div>

              <h2 className="text-2xl font-black text-slate-800 mb-6">{selectedEvent.title}</h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <p className="text-xs font-bold text-slate-400 uppercase mb-1">Tanggal</p>
                  <p className="font-bold text-slate-700 flex items-center gap-2">
                    <CalendarIcon className="w-4 h-4 text-blue-600" /> {formatDateID(selectedEvent.date)}
                  </p>
                </div>
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                  <p className="text-xs font-bold text-slate-400 uppercase mb-1">Waktu</p>
                  <p className="font-bold text-slate-700 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-blue-600" /> {selectedEvent.startTime} - {selectedEvent.endTime} WIB
                  </p>
                </div>
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 md:col-span-2">
                  <p className="text-xs font-bold text-slate-400 uppercase mb-1">Ruangan & Lokasi</p>
                  <p className="font-bold text-blue-900 flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-blue-600" /> {selectedEvent.room}
                  </p>
                </div>
              </div>

              {(selectedEvent.speaker || selectedEvent.recurrence) && (
                <div className="mb-6 space-y-3">
                  {selectedEvent.speaker && (
                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                      <p className="text-xs font-bold text-slate-400 uppercase mb-1">Pembicara / Koordinator / Pendamping</p>
                      <p className="font-bold text-slate-700">{selectedEvent.speaker}</p>
                    </div>
                  )}
                  {selectedEvent.recurrence && (
                    <div className="bg-indigo-50/60 border border-indigo-100 rounded-2xl p-4 flex items-center gap-3 text-sm font-semibold text-indigo-900">
                      <Repeat className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>Jadwal rutin: {describeRecurrence(selectedEvent.recurrence.freq, selectedEvent.date)}, s/d {formatDateID(selectedEvent.recurrence.until)}</span>
                    </div>
                  )}
                </div>
              )}

              {selectedEvent.description && (
                <div className="mb-6">
                  <p className="text-xs font-bold text-slate-400 uppercase mb-2">Keterangan Tambahan</p>
                  <div className="bg-blue-50/50 p-4 rounded-2xl border border-blue-100 text-sm font-medium text-slate-600 whitespace-pre-wrap leading-relaxed">
                    {selectedEvent.description}
                  </div>
                </div>
              )}

              {selectedEvent.flyer && (
                <div className="mt-6 border-t border-slate-100 pt-6">
                  <p className="text-xs font-bold text-slate-400 uppercase mb-4 text-center">Flyer / Poster Acara</p>
                  <div className="rounded-2xl overflow-hidden shadow-lg border border-slate-200 bg-slate-100 flex items-center justify-center max-h-[50vh]">
                    <img src={selectedEvent.flyer} alt="Flyer Kegiatan" className="max-w-full max-h-[50vh] w-auto h-auto object-contain" />
                  </div>
                </div>
              )}

              <div className="mt-8 flex justify-end text-xs font-semibold text-slate-400">
                <p>Diajukan oleh (PIC): <span className="text-slate-700">{selectedEvent.pic}</span></p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}