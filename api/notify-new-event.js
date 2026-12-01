import nodemailer from 'nodemailer';
import { createRemoteJWKSet, jwtVerify } from 'jose';

const FIREBASE_PROJECT_ID = 'kalender-gki-camar';

const JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

// Memverifikasi Firebase ID token dari client TANPA memerlukan Firebase Admin SDK /
// service account - cukup pakai kunci publik Google. Ini mencegah orang luar memanggil
// endpoint ini langsung untuk spam email ke seluruh jemaat.
async function verifyFirebaseIdToken(idToken) {
  const { payload } = await jwtVerify(idToken, JWKS, {
    issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
    audience: FIREBASE_PROJECT_ID,
  });
  return payload;
}

function firestoreFieldToValue(field) {
  if (!field) return null;
  if ('stringValue' in field) return field.stringValue;
  if ('booleanValue' in field) return field.booleanValue;
  return null;
}

// Koleksi "users" boleh dibaca publik (lihat firestore.rules), jadi cukup lewat REST API
// tanpa kredensial khusus.
async function fetchAllUserEmails() {
  const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/users?pageSize=300`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Gagal mengambil daftar users: ${res.status}`);
  const data = await res.json();
  const documents = data.documents || [];
  const emails = documents
    .map((doc) => firestoreFieldToValue(doc.fields?.email))
    .filter((email) => typeof email === 'string' && email.includes('@'));
  return [...new Set(emails)];
}

// Data URL flyer dari client berbentuk "data:image/jpeg;base64,...." - pisahkan
// mime type dan payload base64-nya supaya bisa dilampirkan lewat nodemailer.
function parseFlyerDataUrl(dataUrl) {
  if (typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) return null;
  const mime = match[1];
  const ext = mime.split('/')[1] === 'jpeg' ? 'jpg' : mime.split('/')[1];
  return { mime, base64: match[2], filename: `flyer.${ext}` };
}

function buildEmailHtml(ev, isUpdate, hasFlyer) {
  const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isSeries = !!ev.recurrenceText;
  const heading = isUpdate
    ? (isSeries ? 'Perubahan Jadwal Rutin' : 'Perubahan Jadwal Kegiatan')
    : (isSeries ? 'Jadwal Rutin Baru' : 'Jadwal Kegiatan Baru');
  const intro = isUpdate
    ? 'Ada jadwal kegiatan yang DIUBAH di Kalender GKI Camar:'
    : 'Ada jadwal kegiatan baru yang ditambahkan di Kalender GKI Camar:';
  return `
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto;">
      <h2 style="color:#1e3a8a;">${heading}</h2>
      <p style="color:#334155;">${intro}</p>
      <table style="width:100%; border-collapse:collapse; margin:16px 0;">
        <tr><td style="padding:6px 0; color:#64748b; width:120px;">Kegiatan</td><td style="padding:6px 0; font-weight:bold; color:#0f172a;">${esc(ev.title)}</td></tr>
        <tr><td style="padding:6px 0; color:#64748b;">Tanggal</td><td style="padding:6px 0; color:#0f172a;">${esc(ev.date)}</td></tr>
        <tr><td style="padding:6px 0; color:#64748b;">Waktu</td><td style="padding:6px 0; color:#0f172a;">${esc(ev.startTime)} - ${esc(ev.endTime)} WIB</td></tr>
        <tr><td style="padding:6px 0; color:#64748b;">Ruangan</td><td style="padding:6px 0; color:#0f172a;">${esc(ev.room)}</td></tr>
        <tr><td style="padding:6px 0; color:#64748b;">Badan Pelayan</td><td style="padding:6px 0; color:#0f172a;">${esc(ev.department)}</td></tr>
        <tr><td style="padding:6px 0; color:#64748b;">PIC</td><td style="padding:6px 0; color:#0f172a;">${esc(ev.pic)}</td></tr>
        ${ev.speaker ? `<tr><td style="padding:6px 0; color:#64748b;">Pembicara</td><td style="padding:6px 0; color:#0f172a;">${esc(ev.speaker)}</td></tr>` : ''}
        ${isSeries ? `<tr><td style="padding:6px 0; color:#64748b;">Pengulangan</td><td style="padding:6px 0; color:#0f172a;">${esc(ev.recurrenceText)}</td></tr>` : ''}
      </table>
      ${ev.description ? `<p style="color:#334155; white-space:pre-wrap;">${esc(ev.description)}</p>` : ''}
      ${hasFlyer ? `<div style="margin-top:16px;"><img src="cid:flyer" alt="Flyer" style="max-width:100%; border-radius:8px; border:1px solid #e2e8f0;" /></div>` : ''}
      <p style="color:#94a3b8; font-size:12px; margin-top:24px;">Email otomatis dari Kalender GKI Camar.</p>
    </div>
  `;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    res.status(501).json({ error: 'GMAIL_USER / GMAIL_APP_PASSWORD belum dikonfigurasi di Vercel.' });
    return;
  }

  const idToken = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!idToken) {
    res.status(401).json({ error: 'Token login tidak ditemukan.' });
    return;
  }

  try {
    await verifyFirebaseIdToken(idToken);
  } catch (e) {
    res.status(401).json({ error: 'Token login tidak valid.' });
    return;
  }

  const ev = req.body || {};
  if (!ev.title || !ev.date || !ev.startTime || !ev.endTime) {
    res.status(400).json({ error: 'Data kegiatan tidak lengkap.' });
    return;
  }

  try {
    const emails = await fetchAllUserEmails();
    if (emails.length === 0) {
      res.status(200).json({ sent: 0 });
      return;
    }

    const isUpdate = !!ev.isUpdate;
    const flyer = parseFlyerDataUrl(ev.flyer);

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASSWORD,
      },
    });

    await transporter.sendMail({
      from: `"Kalender GKI Camar" <${process.env.GMAIL_USER}>`,
      to: process.env.GMAIL_USER,
      bcc: emails,
      subject: `${isUpdate ? 'Perubahan Jadwal' : 'Jadwal Baru'}${ev.recurrenceText ? ' Rutin' : ''}: ${ev.title}`,
      html: buildEmailHtml(ev, isUpdate, !!flyer),
      attachments: flyer
        ? [{ filename: flyer.filename, content: flyer.base64, encoding: 'base64', cid: 'flyer' }]
        : [],
    });

    res.status(200).json({ sent: emails.length });
  } catch (e) {
    res.status(500).json({ error: e.message || 'Gagal mengirim notifikasi.' });
  }
}
