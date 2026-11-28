import type { Lang } from '@/i18n/core';

export const DOWNLOAD: Record<
  Lang,
  {
    metaTitle: string;
    metaDescription: string;
    title: string;
    lead: string;
    button: string;
    version: string;
    size: string;
    soonTitle: string;
    soonText: string;
    phoneAlt: string;
    beforeTitle: string;
    needs: [string, string][];
    stepsTitle: string;
    steps: [string, string][];
    permsTitle: string;
    perms: [string, string][];
    dataLink: string;
    safeTitle: string;
    safe: string[];
    checkLabel: string;
  }
> = {
  en: {
    metaTitle: 'Download the Android app',
    metaDescription: 'Download SnapPick for Android: snap your rubbish to see what can be recycled and book a pickup from collectors nearby in Perak. Free, with install steps and file checks.',
    title: 'Get SnapPick for Android',
    lead: 'Free to download, made for the 12 districts of Perak.',
    button: 'Download APK',
    version: 'Version',
    size: 'Size',
    soonTitle: 'The first public release is on its way.',
    soonText: 'The download button appears here as soon as it is published.',
    phoneAlt: 'The SnapPick home screen',
    beforeTitle: 'Before you install',
    needs: [
      ['Android 7.0 or newer', 'On a 64-bit phone, which most phones are. SnapPick is Android only for now.'],
      ['Free to use', 'No subscriptions and no in-app purchases.'],
      ['Internet for pickups', 'Scanning works offline. Requests, the map and SnapBot need a connection.'],
      ['About 140 MB', 'It includes the detector, which runs on your phone.'],
    ],
    stepsTitle: 'Install in four steps',
    steps: [
      ['Download', 'Tap Download APK on your Android phone and wait for the file to finish.'],
      ['Allow the install', 'Open the file. If Android asks, allow installs from your browser or Files app for this one time.'],
      ['Install', 'Tap Install. Android may warn that the app is not from the Play Store; SnapPick is installed directly from this page.'],
      ['Sign in', 'Open SnapPick, sign in with Google or email, and agree to the safety declaration.'],
    ],
    permsTitle: 'What the app asks for',
    perms: [
      ['Camera', 'To take the photo you scan, and the proof photo when you collect.'],
      ['Location', 'Only when you tap “use my location” to place a pickup pin. You can place it by hand instead.'],
      ['Notifications', 'To tell you when your pickup is claimed, started or completed.'],
    ],
    dataLink: 'How your data is handled',
    safeTitle: 'Install safely',
    safe: [
      'Only download SnapPick from this page. Do not install copies shared in chats or other websites.',
      'To update, download the new version and install it over the old one. Your account and requests stay as they are.',
      'To remove the app, uninstall it as usual. To delete your account and data, use Delete Account in Profile first.',
    ],
    checkLabel: 'To check the file on a computer, compare its SHA-256 with the one above. On Windows:',
  },
  ms: {
    metaTitle: 'Muat turun aplikasi Android',
    metaDescription: 'Muat turun SnapPick untuk Android: snap sampah anda untuk melihat apa yang boleh dikitar semula dan tempah kutipan daripada pengutip berdekatan di Perak. Percuma.',
    title: 'Dapatkan SnapPick untuk Android',
    lead: 'Percuma, dibina untuk 12 daerah di Perak.',
    button: 'Muat turun APK',
    version: 'Versi',
    size: 'Saiz',
    soonTitle: 'Keluaran awam pertama akan tiba tidak lama lagi.',
    soonText: 'Butang muat turun akan muncul di sini sebaik sahaja ia diterbitkan.',
    phoneAlt: 'Skrin utama SnapPick',
    beforeTitle: 'Sebelum memasang',
    needs: [
      ['Android 7.0 atau lebih baharu', 'Pada telefon 64-bit, iaitu kebanyakan telefon. Buat masa ini SnapPick hanya untuk Android.'],
      ['Percuma', 'Tiada langganan dan tiada pembelian dalam aplikasi.'],
      ['Internet untuk kutipan', 'Imbasan berfungsi di luar talian. Permintaan, peta dan SnapBot memerlukan sambungan.'],
      ['Kira-kira 140 MB', 'Ia termasuk pengesan yang berjalan pada telefon anda.'],
    ],
    stepsTitle: 'Pasang dalam empat langkah',
    steps: [
      ['Muat turun', 'Tekan Muat turun APK pada telefon Android anda dan tunggu fail selesai.'],
      ['Benarkan pemasangan', 'Buka fail. Jika Android bertanya, benarkan pemasangan daripada pelayar atau aplikasi Fail untuk kali ini sahaja.'],
      ['Pasang', 'Tekan Pasang. Android mungkin memberi amaran bahawa aplikasi bukan daripada Play Store; SnapPick dipasang terus daripada halaman ini.'],
      ['Log masuk', 'Buka SnapPick, log masuk dengan Google atau e-mel, dan bersetuju dengan akuan keselamatan.'],
    ],
    permsTitle: 'Kebenaran yang diminta',
    perms: [
      ['Kamera', 'Untuk mengambil foto imbasan dan foto bukti semasa mengutip.'],
      ['Lokasi', 'Hanya apabila anda menekan “guna lokasi saya” untuk meletakkan pin kutipan. Anda juga boleh meletakkannya sendiri.'],
      ['Pemberitahuan', 'Untuk memaklumkan apabila kutipan anda dituntut, dimulakan atau selesai.'],
    ],
    dataLink: 'Cara data anda dikendalikan',
    safeTitle: 'Pasang dengan selamat',
    safe: [
      'Muat turun SnapPick hanya daripada halaman ini. Jangan pasang salinan yang dikongsi dalam sembang atau laman web lain.',
      'Untuk mengemas kini, muat turun versi baharu dan pasang di atas versi lama. Akaun dan permintaan anda kekal.',
      'Untuk membuang aplikasi, nyahpasang seperti biasa. Untuk memadam akaun dan data, gunakan Padam Akaun dalam Profil dahulu.',
    ],
    checkLabel: 'Untuk menyemak fail pada komputer, bandingkan SHA-256 dengan yang di atas. Pada Windows:',
  },
};
