// Editable site content. It mirrors what the Android app does (see PRODUCT.md and the screens in apps/mobile).

export interface NewsArticle {
  id: string;
  source: string;
  category: string;
  title: string;
  summary: string;
  publishedDate: string;
  imageUrl: string;
  url: string;
  /** Our Bahasa Melayu version of the text shown on the card. The linked article itself is in English. */
  ms: { title: string; summary: string; publishedDate: string };
}

// The same Perak recycling news list as the app's Home tab (apps/mobile/src/lib/news/perakNews.ts), latest first.
// It is a curated list, not a live feed: keep it in sync with the app when articles are added.
export const PERAK_ECO_NEWS: NewsArticle[] = [
  {
    id: 'thestar-ipoh-trash4food-drive',
    source: 'The Star',
    category: 'Community Recycling',
    title: 'Recycling drive brings grocery relief to Ipoh folk',
    summary: 'Trash4Food campaigns at Kinta Heights let residents trade household recyclables directly for essential groceries.',
    publishedDate: 'Sep 2026',
    imageUrl: 'https://apicms.thestar.com.my/uploads/images/2026/09/25/4127987.jpeg',
    url: 'https://www.thestar.com.my/metro/metro-news/2026/09/25/recycling-drive-brings-grocery-relief-to-ipoh-folk',
    ms: {
      title: 'Kempen kitar semula bawa bantuan barang dapur kepada warga Ipoh',
      summary: 'Kempen Trash4Food di Kinta Heights membolehkan penduduk menukar bahan kitar semula isi rumah terus dengan barang dapur.',
      publishedDate: 'Sep 2026',
    },
  },
  {
    id: 'thestar-gof-ewaste-crackdown',
    source: 'The Star',
    category: 'Hazardous Waste',
    title: 'GOF seizes RM9.3mil worth of illegal e-waste in Ipoh',
    summary: 'Authorities raid unlicensed electronic waste processing sites in Perak to protect the environment from toxic residue.',
    publishedDate: 'Aug 2026',
    imageUrl: 'https://apicms.thestar.com.my/uploads/images/2026/08/05/4044202.jpg',
    url: 'https://www.thestar.com.my/news/nation/2026/08/05/gof-seizes-rm93mil-worth-of-illegal-e-waste-14-nabbed-in-integrated-ops-in-ipoh',
    ms: {
      title: 'PGA rampas e-sisa haram bernilai RM9.3 juta di Ipoh',
      summary: 'Pihak berkuasa menyerbu tapak pemprosesan sisa elektronik tanpa lesen di Perak untuk melindungi alam sekitar daripada sisa toksik.',
      publishedDate: 'Ogo 2026',
    },
  },
  {
    id: 'thestar-ipoh-clothing-recycling',
    source: 'The Star',
    category: 'Textile Waste',
    title: 'Ipoh collects over 53,000kg of used clothing for recycling',
    summary: 'City council expands dedicated fabric drop-off points with Shell and Life Line to keep textiles out of landfills.',
    publishedDate: 'Nov 2025',
    imageUrl: 'https://apicms.thestar.com.my/uploads/images/2025/11/01/3600434.jpeg',
    url: 'https://www.thestar.com.my/news/nation/2025/11/01/ipoh-collects-over-53000kg-of-used-clothing-for-recycling',
    ms: {
      title: 'Ipoh kumpul lebih 53,000kg pakaian terpakai untuk dikitar semula',
      summary: 'Majlis bandaraya menambah pusat serahan kain bersama Shell dan Life Line supaya tekstil tidak berakhir di tapak pelupusan.',
      publishedDate: 'Nov 2025',
    },
  },
];

export const FAQ: Record<'en' | 'ms', { q: string; a: string }[]> = {
  en: [
    { q: 'Is SnapPick an official collection scheme?', a: 'No. It is a community pilot for Perak. It is not an official municipal or statutory collection scheme.' },
    { q: 'Which phones does it work on?', a: 'Android phones. The app is installed directly from the Download page.' },
    { q: 'Where can I request a pickup?', a: 'Inside the 12 districts of Perak. You place a pin on the map and the app checks the district for you.' },
    { q: 'What can the scanner recognise?', a: 'Plastic, glass, metal, paper (including cardboard), food waste and general waste. Batteries, bulbs, chemicals and electronics are declared by you, never guessed by the app.' },
    { q: 'Who can see where I live?', a: 'Only the collector who accepts your request sees your exact meeting spot, and only once they start the pickup. Everyone else sees an approximate spot snapped to a grid roughly a kilometre wide.' },
    { q: 'Does it work without internet?', a: 'Scanning runs on your phone, so it works offline. Scans are saved and uploaded when you reconnect.' },
    { q: 'Can I be both a resident and a collector?', a: 'Yes. Any account can request pickups and claim them. Collectors are the only people who get rated.' },
    { q: 'How many jobs can a collector hold?', a: 'Up to three active jobs at a time.' },
    {
      q: 'Can I delete my data?',
      a: 'Yes. In Profile, Delete Account first removes the scan and proof photos you uploaded, then your account, personal info, addresses and saved scans. Your open requests are cancelled and pickups you were collecting go back to the map. Anonymised images already used in past AI training sets cannot be removed one by one.',
    },
  ],
  ms: [
    { q: 'Adakah SnapPick skim kutipan rasmi?', a: 'Tidak. Ia projek perintis komuniti untuk Perak. Ia bukan skim kutipan rasmi majlis atau berkanun.' },
    { q: 'Telefon apa yang disokong?', a: 'Telefon Android. Aplikasi dipasang terus daripada halaman Muat turun.' },
    { q: 'Di mana saya boleh meminta kutipan?', a: 'Dalam 12 daerah di Perak. Anda letakkan pin pada peta dan aplikasi menyemak daerahnya untuk anda.' },
    { q: 'Apa yang boleh dikenal pasti oleh pengimbas?', a: 'Plastik, kaca, logam, kertas (termasuk kadbod), sisa makanan dan sisa am. Bateri, mentol, bahan kimia dan elektronik diisytiharkan oleh anda, tidak diteka oleh aplikasi.' },
    { q: 'Siapa boleh melihat tempat tinggal saya?', a: 'Hanya pengutip yang menerima permintaan anda dapat melihat tempat pertemuan tepat, dan hanya selepas mereka memulakan kutipan. Orang lain hanya melihat kawasan anggaran pada grid kira-kira sekilometer.' },
    { q: 'Adakah ia berfungsi tanpa internet?', a: 'Imbasan berjalan pada telefon anda, jadi ia berfungsi di luar talian. Imbasan disimpan dan dimuat naik apabila anda kembali dalam talian.' },
    { q: 'Bolehkah saya jadi penduduk dan pengutip?', a: 'Boleh. Mana-mana akaun boleh meminta dan menuntut kutipan. Hanya pengutip yang diberi penilaian.' },
    { q: 'Berapa banyak kerja boleh dipegang pengutip?', a: 'Sehingga tiga kerja aktif pada satu masa.' },
    {
      q: 'Bolehkah saya memadamkan data saya?',
      a: 'Boleh. Dalam Profil, Padam Akaun mula-mula membuang foto imbasan dan foto bukti yang anda muat naik, kemudian akaun, maklumat peribadi, alamat dan imbasan yang disimpan. Permintaan terbuka anda dibatalkan dan kutipan yang anda pegang kembali ke peta. Imej tanpa nama yang sudah digunakan dalam set latihan AI dahulu tidak boleh dibuang satu persatu.',
    },
  ],
};
