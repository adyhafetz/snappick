import type { Lang } from '@/i18n/core';

// The terms of use, shown at /terms and linked from Google's sign-in screen. Plain language that matches how the app
// works (see privacy.ts and docs/architecture/PRIVACY.md); not reviewed by a lawyer. Keep both languages saying the
// same thing and change the date when the page changes.

export interface TermsCopy {
  metaTitle: string;
  metaDescription: string;
  title: string;
  lead: string;
  updated: string;
  sections: [string, string[]][];
  privacyNote: string;
  privacyLink: string;
}

export const TERMS: Record<Lang, TermsCopy> = {
  en: {
    metaTitle: 'Terms of service',
    metaDescription: 'The terms for using the SnapPick app, website and community dashboard in Perak.',
    title: 'Terms of service',
    lead: 'The rules for using the SnapPick app, website and dashboard. By creating an account or using SnapPick you agree to them.',
    updated: 'Last updated 28 November 2026',
    sections: [
      ['What SnapPick is', [
        'SnapPick is a university final year project and community pilot for Perak. It helps people identify household waste and arrange pickups of recyclables between residents and collectors.',
        'It is not an official municipal or statutory collection scheme, and it may change, pause or end.',
        'SnapPick is free. It handles no payments.',
      ]],
      ['Your account', [
        'Give accurate information and keep your password to yourself. You are responsible for what is done with your account.',
        'You can sign in with email and password or with Google.',
        'You can delete your account at any time from Profile.',
        'We may suspend or remove an account that breaks these terms or puts others at risk.',
      ]],
      ['Using the scanner and SnapBot', [
        'The detector and SnapBot can be wrong. Check each item yourself and follow local rules.',
        'Their answers are general guidance, not professional, legal or safety advice.',
      ]],
      ['Pickups', [
        'Pickups are arrangements between community members. SnapPick does not employ collectors and does not guarantee that a pickup will happen.',
        'Offer only clean, dry recyclables. Never offer hazardous items such as batteries, bulbs, chemicals, sharps or electronics.',
        'Meet safely, in daytime hours, and treat each other with respect. Follow the community policy on the privacy page.',
        'Ratings and dispute decisions are used to keep pickups fair. An administrator reviews disputes.',
      ]],
      ['Acceptable use', [
        'Do not use SnapPick to harass anyone, to collect other people’s personal details, to send false requests or proof photos, or to break the law.',
        'Do not attack, overload or try to get around the security of the app, the website or its services.',
      ]],
      ['Your photos and content', [
        'Photos and notes you add stay yours. You allow SnapPick to store and show them as needed to run pickups.',
        'Scan photos are used to improve the detector only if you switch on Photo Backup and AI Model Training. Copies already approved for training cannot be withdrawn one by one.',
      ]],
      ['No guarantee and limits', [
        'SnapPick is provided as it is, without any promise that it will be accurate, available or free of faults.',
        'As far as the law allows, the project is not liable for loss or damage from using it, from relying on its results, or from meetings arranged through it.',
      ]],
      ['Changes, law and contact', [
        'When these terms change, the date at the top changes. Continuing to use SnapPick means you accept the new version.',
        'These terms are governed by the laws of Malaysia.',
        'To ask a question or report a problem, use the feedback form on this website.',
      ]],
    ],
    privacyNote: 'How your information is handled is described in the',
    privacyLink: 'privacy and policy page',
  },
  ms: {
    metaTitle: 'Terma perkhidmatan',
    metaDescription: 'Terma penggunaan aplikasi, laman web dan papan pemuka komuniti SnapPick di Perak.',
    title: 'Terma perkhidmatan',
    lead: 'Peraturan penggunaan aplikasi, laman web dan papan pemuka SnapPick. Dengan mencipta akaun atau menggunakan SnapPick, anda bersetuju dengannya.',
    updated: 'Kemas kini terakhir 28 November 2026',
    sections: [
      ['Apa itu SnapPick', [
        'SnapPick ialah projek tahun akhir universiti dan perintis komuniti untuk Perak. Ia membantu orang ramai mengenal pasti sisa isi rumah dan mengatur kutipan bahan kitar semula antara penduduk dan pengutip.',
        'Ia bukan skim kutipan rasmi majlis atau berkanun, dan ia boleh berubah, dihentikan sementara atau ditamatkan.',
        'SnapPick percuma. Ia tidak mengendalikan sebarang bayaran.',
      ]],
      ['Akaun anda', [
        'Berikan maklumat yang tepat dan rahsiakan kata laluan anda. Anda bertanggungjawab atas apa yang dilakukan dengan akaun anda.',
        'Anda boleh log masuk dengan e-mel dan kata laluan atau dengan Google.',
        'Anda boleh memadam akaun bila-bila masa daripada Profil.',
        'Kami boleh menggantung atau membuang akaun yang melanggar terma ini atau membahayakan orang lain.',
      ]],
      ['Menggunakan pengimbas dan SnapBot', [
        'Pengesan dan SnapBot boleh silap. Semak setiap item sendiri dan patuhi peraturan setempat.',
        'Jawapan mereka ialah panduan am, bukan nasihat profesional, undang-undang atau keselamatan.',
      ]],
      ['Kutipan', [
        'Kutipan ialah aturan antara ahli komuniti. SnapPick tidak menggaji pengutip dan tidak menjamin kutipan akan berlaku.',
        'Tawarkan hanya bahan kitar semula yang bersih dan kering. Jangan sekali-kali tawarkan barang berbahaya seperti bateri, mentol, bahan kimia, objek tajam atau elektronik.',
        'Berjumpa dengan selamat pada waktu siang dan saling menghormati. Patuhi polisi komuniti pada halaman privasi.',
        'Penilaian dan keputusan pertikaian digunakan supaya kutipan adil. Pentadbir menyemak pertikaian.',
      ]],
      ['Penggunaan yang dibenarkan', [
        'Jangan gunakan SnapPick untuk mengganggu sesiapa, mengumpul butiran peribadi orang lain, menghantar permintaan atau foto bukti palsu, atau melanggar undang-undang.',
        'Jangan menyerang, membebankan atau cuba memintas keselamatan aplikasi, laman web atau perkhidmatannya.',
      ]],
      ['Foto dan kandungan anda', [
        'Foto dan nota yang anda tambah kekal milik anda. Anda membenarkan SnapPick menyimpan dan memaparkannya setakat yang perlu untuk menjalankan kutipan.',
        'Foto imbasan digunakan untuk menambah baik pengesan hanya jika anda menghidupkan Sandaran Foto dan Latihan Model AI. Salinan yang sudah diluluskan untuk latihan tidak boleh ditarik balik satu per satu.',
      ]],
      ['Tiada jaminan dan had', [
        'SnapPick disediakan seadanya, tanpa janji bahawa ia tepat, sentiasa tersedia atau bebas daripada kesilapan.',
        'Setakat yang dibenarkan undang-undang, projek ini tidak bertanggungjawab atas kerugian atau kerosakan akibat penggunaannya, kebergantungan pada keputusannya, atau pertemuan yang diatur melaluinya.',
      ]],
      ['Perubahan, undang-undang dan hubungan', [
        'Apabila terma ini berubah, tarikh di atas turut berubah. Terus menggunakan SnapPick bermakna anda menerima versi baharu.',
        'Terma ini tertakluk pada undang-undang Malaysia.',
        'Untuk bertanya atau melaporkan masalah, gunakan borang maklum balas di laman web ini.',
      ]],
    ],
    privacyNote: 'Cara maklumat anda dikendalikan diterangkan pada',
    privacyLink: 'halaman privasi dan polisi',
  },
};
