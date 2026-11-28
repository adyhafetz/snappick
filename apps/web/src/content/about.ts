import type { Lang } from '@/i18n/core';

export const ABOUT: Record<
  Lang,
  {
    metaTitle: string;
    metaDescription: string;
    titleBefore: string;
    titleWord: string;
    titleAfter: string;
    lead: string;
    whyTitle: string;
    stats: [string, string][];
    whyText: string;
    howTitle: string;
    steps: [string, string][];
    standTitle: string;
    pillars: [string, string][];
    hoodTitle: string;
    tech: [string, string][];
    pilotTitle: string;
    pilot: string[];
    creditsTitle: string;
    creditsLead: string;
    by: string;
    seeSource: string;
    download: string;
    dashboard: string;
  }
> = {
  en: {
    metaTitle: 'About',
    metaDescription: 'Why SnapPick exists: a community recycling pilot for Perak that tells residents what can be recycled and connects them with collectors nearby.',
    titleBefore: 'Recycling in Perak, made ',
    titleWord: 'simple',
    titleAfter: '.',
    lead: 'SnapPick helps residents know what can be recycled and connects them with collectors nearby, so less of Perak’s rubbish ends up in landfill.',
    whyTitle: 'Why it matters',
    stats: [
      ['54%', 'of Perak households put an item in the general bin when they are not sure where it goes.'],
      ['82.5%', 'of Malaysia’s household waste ends up in landfill.'],
    ],
    whyText: 'Sorting is confusing and collection is hard to arrange, so recyclables end up in the general bin. SnapPick tackles both: it removes the guesswork, and it makes handing recyclables over as easy as booking a pickup.',
    howTitle: 'How it works',
    steps: [
      ['Sort', 'One photo tells you what each item is and whether it can be recycled, with quick tips to prepare it.'],
      ['Collect', 'Book a pickup. Collectors nearby see the area on a live map and come to your door.'],
      ['Community', 'A public dashboard shows how Perak recycles, district by district.'],
    ],
    standTitle: 'What we stand for',
    pillars: [
      ['Easy for residents', 'Detection runs on your phone, so it works even without a signal. You can always correct what it found.'],
      ['Made for collectors', 'A live map of open pickups, up to three jobs at a time, and ratings that build trust.'],
      ['Private by design', 'Your address is shared only with the collector who starts your pickup. Photos are stripped of location data.'],
      ['Open about results', 'Totals by district for everyone to see, with small groups hidden to protect people.'],
    ],
    hoodTitle: 'Under the hood',
    tech: [
      ['Detector', 'YOLO26 Small, chosen after comparing four models on the same data, running on the phone.'],
      ['Categories', 'Plastic, glass, metal, paper (with cardboard), food waste and general waste.'],
      ['App', 'Android, built with React Native and Expo.'],
      ['Data', 'Supabase, with the public dashboard built from published totals only.'],
    ],
    pilotTitle: 'A community pilot',
    pilot: [
      'SnapPick began as a university final year project and runs as a community pilot for Perak. It is not an official municipal or statutory collection scheme, and the dashboard shows activity from people using the app, not from every household.',
      'The detector can be wrong, so the app always asks you to check what it found before you request a pickup.',
    ],
    creditsTitle: 'Data credits',
    creditsLead: 'The detector is trained on photos from SnapPick users who agreed to share them, and on these public datasets:',
    by: 'by',
    seeSource: 'see source',
    download: 'Download the app',
    dashboard: 'See the dashboard',
  },
  ms: {
    metaTitle: 'Tentang',
    metaDescription: 'Mengapa SnapPick wujud: projek perintis kitar semula komuniti untuk Perak yang memberitahu penduduk apa yang boleh dikitar semula dan menghubungkan mereka dengan pengutip berdekatan.',
    titleBefore: 'Kitar semula di Perak, dibuat ',
    titleWord: 'mudah',
    titleAfter: '.',
    lead: 'SnapPick membantu penduduk mengetahui apa yang boleh dikitar semula dan menghubungkan mereka dengan pengutip berdekatan, supaya kurang sampah Perak berakhir di tapak pelupusan.',
    whyTitle: 'Mengapa ia penting',
    stats: [
      ['54%', 'isi rumah di Perak membuang item ke dalam tong sisa am apabila tidak pasti ke mana ia patut pergi.'],
      ['82.5%', 'sisa isi rumah Malaysia berakhir di tapak pelupusan.'],
    ],
    whyText: 'Mengasingkan sisa mengelirukan dan kutipan sukar diatur, jadi bahan kitar semula berakhir di tong sisa am. SnapPick menangani kedua-duanya: ia menghilangkan tekaan, dan menjadikan penyerahan bahan kitar semula semudah menempah kutipan.',
    howTitle: 'Cara ia berfungsi',
    steps: [
      ['Asingkan', 'Satu foto memberitahu anda apa setiap item dan sama ada ia boleh dikitar semula, berserta tip ringkas untuk menyediakannya.'],
      ['Kutip', 'Tempah kutipan. Pengutip berdekatan melihat kawasan pada peta langsung dan datang ke depan rumah anda.'],
      ['Komuniti', 'Papan pemuka awam menunjukkan cara Perak kitar semula, daerah demi daerah.'],
    ],
    standTitle: 'Pegangan kami',
    pillars: [
      ['Mudah untuk penduduk', 'Pengesanan berjalan pada telefon anda, jadi ia berfungsi walaupun tanpa liputan. Anda sentiasa boleh membetulkan hasilnya.'],
      ['Dibina untuk pengutip', 'Peta langsung kutipan terbuka, sehingga tiga kerja serentak, dan penilaian yang membina kepercayaan.'],
      ['Privasi sejak reka bentuk', 'Alamat anda dikongsi hanya dengan pengutip yang memulakan kutipan. Data lokasi dibuang daripada foto.'],
      ['Telus tentang hasil', 'Jumlah mengikut daerah untuk semua, dengan kumpulan kecil disembunyikan demi melindungi orang.'],
    ],
    hoodTitle: 'Di sebalik tabir',
    tech: [
      ['Pengesan', 'YOLO26 Small, dipilih selepas membandingkan empat model pada data yang sama, berjalan pada telefon.'],
      ['Kategori', 'Plastik, kaca, logam, kertas (termasuk kadbod), sisa makanan dan sisa am.'],
      ['Aplikasi', 'Android, dibina dengan React Native dan Expo.'],
      ['Data', 'Supabase, dengan papan pemuka awam dibina daripada jumlah yang diterbitkan sahaja.'],
    ],
    pilotTitle: 'Projek perintis komuniti',
    pilot: [
      'SnapPick bermula sebagai projek tahun akhir universiti dan berjalan sebagai projek perintis komuniti untuk Perak. Ia bukan skim kutipan rasmi majlis atau berkanun, dan papan pemuka menunjukkan aktiviti pengguna aplikasi, bukan semua isi rumah.',
      'Pengesan boleh tersilap, jadi aplikasi sentiasa meminta anda menyemak hasilnya sebelum membuat permintaan kutipan.',
    ],
    creditsTitle: 'Kredit data',
    creditsLead: 'Pengesan dilatih dengan foto daripada pengguna SnapPick yang bersetuju berkongsi, dan dengan set data awam berikut:',
    by: 'oleh',
    seeSource: 'lihat sumber',
    download: 'Muat turun aplikasi',
    dashboard: 'Lihat papan pemuka',
  },
};
