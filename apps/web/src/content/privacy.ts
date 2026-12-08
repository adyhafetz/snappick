import type { Lang } from '@/i18n/core';

// Every statement here matches what the app, website and database do (docs/architecture/PRIVACY.md, apps/mobile:
// upload.ts, proof-metadata.ts, delete-stored-files.ts, profile.tsx, the consent screens; /feedback). Keep both
// languages saying the same thing, and change the date when the page changes.

export interface PrivacyCopy {
  metaTitle: string;
  metaDescription: string;
  title: string;
  lead: string;
  updated: string;
  onPage: string;
  shortLabel: string;
  short: string;
  toc: [string, string][];
  collect: [string, string][];
  collectNote: string;
  use: string[];
  useNote: string;
  whoHead: [string, string, string];
  who: [string, string, string][];
  third: [string, string][];
  keep: string[];
  rights: string[];
  security: string[];
  /** What is received from Google, for the sign-in screen and the administrator's Google Drive connection. */
  google: string[];
  policy: [string, string[]][];
  changes: string;
}

export const PRIVACY: Record<Lang, PrivacyCopy> = {
  en: {
    metaTitle: 'Privacy and policy',
    metaDescription: 'How SnapPick handles your account, photos, address and location: what we collect, who can see it, who we share it with, how long we keep it and how to delete it.',
    title: 'Privacy and policy',
    lead: 'What SnapPick collects, who can see it and how you stay in control. Plus the rules everyone follows when they request or collect.',
    updated: 'Last updated 28 November 2026',
    onPage: 'On this page',
    shortLabel: 'In short:',
    short: 'scanning happens on your phone. Your exact address is shared only with the collector who starts your pickup. Photos leave your phone only if you allow it, and lose their location data first. You can delete everything from Profile.',
    toc: [
      ['collect', 'What we collect'],
      ['use', 'How we use it'],
      ['who', 'Who can see what'],
      ['third', 'Services we use'],
      ['google', 'Information from Google'],
      ['keep', 'How long we keep it'],
      ['rights', 'Your choices'],
      ['security', 'Security'],
      ['policy', 'Community policy'],
      ['changes', 'Changes and questions'],
    ],
    collect: [
      ['Account', 'Your email address and how you sign in (Google or email and password), a display name, and a phone number only if you add one.'],
      ['Scans', 'The labels and results of each scan, and the corrections you make. They are saved to your account even when the photo stays on your phone.'],
      ['Photos', 'Scan photos only if Photo Backup and AI Model Training are both on. Proof photos from collectors are always kept, as the record of a pickup.'],
      ['Pickup requests', 'Your address, an exact meeting point, the items, a time slot, and any notes or access instructions you write.'],
      ['Ratings and disputes', 'The star rating a requester gives a collector, and any issue someone reports.'],
      ['Device', 'A notification token so the app can tell you about your pickups. It is removed when you sign out.'],
      ['Choices', 'Your Photo Backup, AI Model Training and safety settings, with the date you set them.'],
      ['Feedback form', 'If you answer the website’s feedback form, an automatic participant number, role and answers and, if you give them, your gender, age group and device model. Opened from the app, the form fills in the phone model; you can change or clear it. It asks for no name or email, and is separate from your account.'],
    ],
    collectNote: 'Before any photo is uploaded, the app shrinks it to at most 800 pixels and removes its location and other hidden data. Your location is read only when you tap “use my location” to place a pickup pin.',
    use: [
      'To run the app: show your results, send your requests to collectors and notify you about your pickups.',
      'To keep pickups fair and safe: ratings, proof photos and dispute reviews.',
      'To improve the detector, only with photos from people who switched AI Model Training on. A person reviews every photo and label before it is used.',
      'To publish totals by district on the public dashboard, with small groups hidden.',
      'To evaluate SnapPick for the university project, using the anonymous feedback answers.',
    ],
    useNote: 'We do not sell your data, show adverts or use tracking cookies. The only cookie remembers your language choice.',
    whoHead: ['Information', 'Who can see it', 'Never shown to'],
    who: [
      ['Your exact address and meeting point', 'You; the collector who claims your request, once they start the pickup', 'Everyone else, including other collectors'],
      ['The area of your request', 'Collectors on the live map (a spot roughly a kilometre wide, and the district)', 'The public'],
      ['Scan photos you share', 'You; SnapPick administrators, who review them for training', 'Collectors and the public'],
      ['Proof photos', 'The requester, the collector and administrators', 'The public'],
      ['Your name and rating', 'People you exchange a pickup with; administrators', 'The public'],
      ['Feedback answers', 'SnapPick administrators', 'The public'],
      ['Totals by district and month', 'Everyone, on the public dashboard', 'Any figure from fewer than 5 households'],
    ],
    third: [
      ['Supabase', 'Hosts the database, sign-in and photo storage.'],
      ['Google', 'Only if you choose Google sign-in; Google Drive for the administrator’s own training photos.'],
      ['Firebase Cloud Messaging', 'Delivers notifications. It receives your device token and a short message such as “Your pickup is completed”, never your address or photos.'],
      ['OpenAI', 'Writes SnapBot’s answers. It receives the question you type, never your photos, address or account details. Do not type personal details into SnapBot.'],
      ['Map tiles', 'The map is drawn from public map tiles. Your exact pickup point is never sent to a map or routing service.'],
    ],
    keep: [
      'Uploaded scan photos and proof photos are deleted automatically 90 days after they are taken.',
      'Your account, scans and requests are kept until you delete your account.',
      'Photos that an administrator has already approved into a training set, and models trained on them, cannot be recalled one by one. They contain no location data and no account details.',
      'Feedback answers are kept until the project has been assessed.',
    ],
    rights: [
      'Turn Photo Backup or AI Model Training off at any time in Profile. Photos still waiting on your phone are then not uploaded, and shared photos leave the training pool at the next check.',
      'Edit your name and phone number in Profile.',
      'Delete your account in Profile. The app first removes every scan and proof photo you uploaded, then your account, personal details, addresses and saved scans. Open requests are cancelled and pickups you were collecting go back to the map.',
      'A proof photo for a pickup that is still awaiting confirmation or under dispute is kept until that pickup is settled.',
    ],
    security: [
      'Every table is protected so people can read only what is theirs or what they are allowed to see.',
      'Exact addresses live in one private table and reach a collector only through a checked request, once the pickup starts.',
      'Photos are stored privately and shown through short-lived links.',
    ],
    google: [
      'Google sign-in gives SnapPick your name, email address and basic profile. They are used only to create and sign in to your account.',
      'The administrator dashboard can connect the project owner’s own Google Drive. Only the owner can do this; it never asks other users for access to their Drive.',
      'Through that connection SnapPick creates a “snappick” folder with an “images” folder, saves the owner’s training photos there, and reads the photos in that folder to prepare them for training. It does not read, change or delete other files in the Drive.',
      'The connection token is kept on the SnapPick server, is not shared, and is removed when the owner disconnects. Access can also be removed at any time in the Google account’s security settings.',
      'SnapPick’s use and transfer of information received from Google APIs follows the Google API Services User Data Policy, including the Limited Use requirements. Google data is not sold, used for advertising, or used to train general-purpose AI models.',
    ],
    policy: [
      ['What can be offered for pickup', [
        'Clean, dry plastic, paper and cardboard, metal and glass.',
        'No hazardous items. Batteries, bulbs, chemicals, sharps and electronics are declared by you and never collected through SnapPick.',
        'The detector can be wrong. Low-confidence results need your tap to confirm, so check every item before you send a request.',
      ]],
      ['When you request a pickup', [
        'Give accurate item counts, clear access instructions and a safe meeting spot during daytime hours.',
        'You can have up to 5 open requests at a time, at addresses inside the 12 districts of Perak.',
      ]],
      ['When you collect', [
        'Hold up to 3 active jobs at a time. A job you claim but do not start returns to the map after 24 hours.',
        'Finish with a proof photo taken within the last 12 hours, or report why nothing was collected.',
        'Hand over promptly and treat everyone with respect.',
      ]],
      ['Confirmations, ratings and disputes', [
        'The requester confirms a pickup by rating the collector from 1 to 5 stars. Only collectors are rated.',
        'A pickup completes by itself 48 hours after the proof is submitted, unless someone reports an issue.',
        'An administrator reviews every dispute. If it is upheld, the pickup counts as not collected and as a 1-star rating.',
      ]],
      ['SnapBot', ['SnapBot gives general recycling advice. It is not official guidance and can be wrong, so follow local rules when in doubt.']],
    ],
    changes: 'SnapPick is a community pilot for Perak, not an official municipal or statutory collection scheme. When the app changes, this page is updated and the date at the top changes with it. This page describes how the app works in plain language; it has not been reviewed as legal terms.',
  },
  ms: {
    metaTitle: 'Privasi dan polisi',
    metaDescription: 'Cara SnapPick mengendalikan akaun, foto, alamat dan lokasi anda: apa yang kami kumpul, siapa boleh melihatnya, dengan siapa ia dikongsi, berapa lama disimpan dan cara memadamnya.',
    title: 'Privasi dan polisi',
    lead: 'Apa yang SnapPick kumpul, siapa boleh melihatnya dan cara anda mengawalnya. Serta peraturan yang dipatuhi semua orang semasa meminta atau mengutip.',
    updated: 'Kemas kini terakhir 28 November 2026',
    onPage: 'Di halaman ini',
    shortLabel: 'Ringkasnya:',
    short: 'imbasan berlaku pada telefon anda. Alamat tepat anda dikongsi hanya dengan pengutip yang memulakan kutipan. Foto keluar dari telefon hanya jika anda benarkan, dan data lokasinya dibuang dahulu. Anda boleh memadam semuanya daripada Profil.',
    toc: [
      ['collect', 'Apa yang kami kumpul'],
      ['use', 'Cara ia digunakan'],
      ['who', 'Siapa boleh melihat apa'],
      ['third', 'Perkhidmatan yang digunakan'],
      ['google', 'Maklumat daripada Google'],
      ['keep', 'Tempoh simpanan'],
      ['rights', 'Pilihan anda'],
      ['security', 'Keselamatan'],
      ['policy', 'Polisi komuniti'],
      ['changes', 'Perubahan dan pertanyaan'],
    ],
    collect: [
      ['Akaun', 'Alamat e-mel dan cara anda log masuk (Google atau e-mel dan kata laluan), nama paparan, dan nombor telefon hanya jika anda menambahnya.'],
      ['Imbasan', 'Label dan keputusan setiap imbasan, serta pembetulan anda. Ia disimpan dalam akaun walaupun foto kekal pada telefon.'],
      ['Foto', 'Foto imbasan hanya jika Sandaran Foto dan Latihan Model AI kedua-duanya dihidupkan. Foto bukti daripada pengutip sentiasa disimpan sebagai rekod kutipan.'],
      ['Permintaan kutipan', 'Alamat, titik pertemuan tepat, item, slot masa, dan sebarang nota atau arahan akses yang anda tulis.'],
      ['Penilaian dan pertikaian', 'Penilaian bintang yang diberikan peminta kepada pengutip, dan sebarang isu yang dilaporkan.'],
      ['Peranti', 'Token pemberitahuan supaya aplikasi boleh memaklumkan tentang kutipan anda. Ia dibuang apabila anda log keluar.'],
      ['Pilihan', 'Tetapan Sandaran Foto, Latihan Model AI dan keselamatan, berserta tarikh anda menetapkannya.'],
      ['Borang maklum balas', 'Jika anda menjawab borang maklum balas di laman web: kod peserta, peranan dan jawapan anda serta, jika diberikan, jantina, kumpulan umur dan model telefon anda. Apabila dibuka daripada aplikasi, borang mengisi model telefon; anda boleh menukar atau mengosongkannya. Ia tidak meminta nama atau e-mel, dan berasingan daripada akaun anda.'],
    ],
    collectNote: 'Sebelum foto dimuat naik, aplikasi mengecilkannya kepada paling banyak 800 piksel dan membuang data lokasi serta data tersembunyi lain. Lokasi anda dibaca hanya apabila anda menekan “guna lokasi saya” untuk meletakkan pin kutipan.',
    use: [
      'Untuk menjalankan aplikasi: memaparkan keputusan, menghantar permintaan kepada pengutip dan memaklumkan tentang kutipan.',
      'Untuk memastikan kutipan adil dan selamat: penilaian, foto bukti dan semakan pertikaian.',
      'Untuk menambah baik pengesan, hanya dengan foto daripada orang yang menghidupkan Latihan Model AI. Seorang manusia menyemak setiap foto dan label sebelum digunakan.',
      'Untuk menerbitkan jumlah mengikut daerah pada papan pemuka awam, dengan kumpulan kecil disembunyikan.',
      'Untuk menilai SnapPick bagi projek universiti, menggunakan jawapan maklum balas tanpa nama.',
    ],
    useNote: 'Kami tidak menjual data anda, memaparkan iklan atau menggunakan kuki penjejakan. Satu-satunya kuki mengingati pilihan bahasa anda.',
    whoHead: ['Maklumat', 'Siapa boleh melihat', 'Tidak ditunjukkan kepada'],
    who: [
      ['Alamat dan titik pertemuan tepat', 'Anda; pengutip yang menuntut permintaan anda, selepas mereka memulakan kutipan', 'Orang lain, termasuk pengutip lain'],
      ['Kawasan permintaan anda', 'Pengutip pada peta langsung (kawasan kira-kira sekilometer, dan daerah)', 'Orang awam'],
      ['Foto imbasan yang anda kongsi', 'Anda; pentadbir SnapPick yang menyemaknya untuk latihan', 'Pengutip dan orang awam'],
      ['Foto bukti', 'Peminta, pengutip dan pentadbir', 'Orang awam'],
      ['Nama dan penilaian anda', 'Orang yang berurusan kutipan dengan anda; pentadbir', 'Orang awam'],
      ['Jawapan maklum balas', 'Pentadbir SnapPick', 'Orang awam'],
      ['Jumlah mengikut daerah dan bulan', 'Semua orang, pada papan pemuka awam', 'Sebarang angka daripada kurang 5 isi rumah'],
    ],
    third: [
      ['Supabase', 'Menempatkan pangkalan data, log masuk dan storan foto.'],
      ['Google', 'Hanya jika anda memilih log masuk Google; Google Drive untuk foto latihan pentadbir sendiri.'],
      ['Firebase Cloud Messaging', 'Menghantar pemberitahuan. Ia menerima token peranti dan mesej ringkas seperti “Kutipan anda selesai”, bukan alamat atau foto anda.'],
      ['OpenAI', 'Menulis jawapan SnapBot. Ia menerima soalan yang anda taip, bukan foto, alamat atau butiran akaun. Jangan taip butiran peribadi kepada SnapBot.'],
      ['Jubin peta', 'Peta dilukis daripada jubin peta awam. Titik kutipan tepat anda tidak pernah dihantar kepada perkhidmatan peta atau laluan.'],
    ],
    keep: [
      'Foto imbasan dan foto bukti yang dimuat naik dipadam secara automatik 90 hari selepas diambil.',
      'Akaun, imbasan dan permintaan anda disimpan sehingga anda memadam akaun.',
      'Foto yang telah diluluskan pentadbir ke dalam set latihan, dan model yang dilatih dengannya, tidak boleh ditarik balik satu persatu. Ia tiada data lokasi atau butiran akaun.',
      'Jawapan maklum balas disimpan sehingga projek selesai dinilai.',
    ],
    rights: [
      'Matikan Sandaran Foto atau Latihan Model AI pada bila-bila masa dalam Profil. Foto yang masih menunggu pada telefon tidak akan dimuat naik, dan foto yang dikongsi dikeluarkan daripada kumpulan latihan pada semakan seterusnya.',
      'Ubah nama dan nombor telefon dalam Profil.',
      'Padam akaun dalam Profil. Aplikasi mula-mula membuang setiap foto imbasan dan foto bukti yang anda muat naik, kemudian akaun, butiran peribadi, alamat dan imbasan yang disimpan. Permintaan terbuka dibatalkan dan kutipan yang anda pegang kembali ke peta.',
      'Foto bukti bagi kutipan yang masih menunggu pengesahan atau dalam pertikaian disimpan sehingga kutipan itu diselesaikan.',
    ],
    security: [
      'Setiap jadual dilindungi supaya orang hanya boleh membaca kepunyaan mereka atau yang dibenarkan.',
      'Alamat tepat berada dalam satu jadual peribadi dan sampai kepada pengutip hanya melalui permintaan yang disemak, selepas kutipan bermula.',
      'Foto disimpan secara peribadi dan dipaparkan melalui pautan jangka pendek.',
    ],
    google: [
      'Log masuk Google memberi SnapPick nama, alamat e-mel dan profil asas anda. Ia digunakan hanya untuk mencipta dan log masuk ke akaun anda.',
      'Papan pentadbir boleh menyambung Google Drive milik pemilik projek sendiri. Hanya pemilik boleh melakukannya; ia tidak pernah meminta pengguna lain mengakses Drive mereka.',
      'Melalui sambungan itu SnapPick mencipta folder “snappick” dengan folder “images”, menyimpan foto latihan pemilik di situ, dan membaca foto dalam folder itu untuk menyediakannya bagi latihan. Ia tidak membaca, mengubah atau memadam fail lain dalam Drive.',
      'Token sambungan disimpan pada pelayan SnapPick, tidak dikongsi, dan dibuang apabila pemilik memutuskan sambungan. Akses juga boleh dibuang bila-bila masa dalam tetapan keselamatan akaun Google.',
      'Penggunaan dan pemindahan maklumat yang diterima daripada API Google oleh SnapPick mematuhi Dasar Data Pengguna Perkhidmatan API Google, termasuk keperluan Penggunaan Terhad. Data Google tidak dijual, tidak digunakan untuk pengiklanan, dan tidak digunakan untuk melatih model AI umum.',
    ],
    policy: [
      ['Apa yang boleh diminta untuk dikutip', [
        'Plastik, kertas dan kadbod, logam dan kaca yang bersih dan kering.',
        'Tiada barang berbahaya. Bateri, mentol, bahan kimia, benda tajam dan elektronik diisytiharkan oleh anda dan tidak dikutip melalui SnapPick.',
        'Pengesan boleh tersilap. Keputusan berkeyakinan rendah perlu disahkan, jadi semak setiap item sebelum menghantar permintaan.',
      ]],
      ['Semasa meminta kutipan', [
        'Berikan bilangan item yang tepat, arahan akses yang jelas dan tempat pertemuan selamat pada waktu siang.',
        'Anda boleh mempunyai sehingga 5 permintaan terbuka pada satu masa, di alamat dalam 12 daerah di Perak.',
      ]],
      ['Semasa mengutip', [
        'Pegang sehingga 3 kerja aktif pada satu masa. Kerja yang dituntut tetapi tidak dimulakan kembali ke peta selepas 24 jam.',
        'Selesaikan dengan foto bukti yang diambil dalam 12 jam terakhir, atau laporkan sebab tiada apa dikutip.',
        'Serahkan dengan segera dan layan semua orang dengan hormat.',
      ]],
      ['Pengesahan, penilaian dan pertikaian', [
        'Peminta mengesahkan kutipan dengan menilai pengutip daripada 1 hingga 5 bintang. Hanya pengutip dinilai.',
        'Kutipan selesai dengan sendirinya 48 jam selepas bukti dihantar, melainkan seseorang melaporkan isu.',
        'Pentadbir menyemak setiap pertikaian. Jika diterima, kutipan dikira tidak dikutip dan sebagai penilaian 1 bintang.',
      ]],
      ['SnapBot', ['SnapBot memberi nasihat kitar semula umum. Ia bukan panduan rasmi dan boleh tersilap, jadi ikut peraturan tempatan jika ragu.']],
    ],
    changes: 'SnapPick ialah projek perintis komuniti untuk Perak, bukan skim kutipan rasmi majlis atau berkanun. Apabila aplikasi berubah, halaman ini dikemas kini dan tarikh di atas turut berubah. Halaman ini menerangkan cara aplikasi berfungsi dalam bahasa mudah; ia belum disemak sebagai terma undang-undang.',
  },
};
