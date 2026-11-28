/**
 * Where people in each of Perak's 12 districts can turn when a pickup is not collected, shown with "Requests not
 * collected" on the dashboard and in the report.
 *
 * One entry per district. It is a recycling business where one could be read on a public page; otherwise it is the local
 * council or district office, clearly marked, to ask. Only details read on the linked page are listed (checked on the
 * date below): business and office contacts only, no personal names. SnapPick has no arrangement with any of them and has
 * not contacted them. Check the links again before relying on them.
 */
export const RECYCLERS_CHECKED = '26 November 2026';

export interface DistrictContact {
  /** perak_districts.slug */
  district: string;
  districtName: string;
  kind: 'recycler' | 'office';
  name: string;
  address?: string;
  /** What it takes, for a recycler, when the page says. */
  accepts?: string;
  /** As people read it; absent when the page shows no complete number. */
  phone?: string;
  /** For the tel: link, digits with country code. */
  tel?: string;
  /** The page the details were read on. */
  url: string;
  /** What kind of page that is. */
  source: 'Business website' | 'Official website' | 'Drop-off list' | 'Directory listing' | 'Community list';
}

export const DISTRICT_CONTACTS: DistrictContact[] = [
  {
    district: 'bagan-datuk', districtName: 'Bagan Datuk', kind: 'office',
    name: 'Pejabat Daerah dan Tanah Bagan Datuk (district office)',
    address: 'Batu 23 1/2, Jalan Simpang Tiga Rungkup, 36200 Selekoh',
    phone: '05-646 6405', tel: '+6056466405',
    url: 'https://ptg.perak.gov.my/portal/web/bagan-datuk', source: 'Official website',
  },
  {
    district: 'batang-padang', districtName: 'Batang Padang', kind: 'office',
    name: 'Majlis Daerah Tapah (district council)',
    phone: '05-401 1326', tel: '+6054011326',
    url: 'http://www.mdtapah.gov.my/', source: 'Official website',
  },
  {
    district: 'hilir-perak', districtName: 'Hilir Perak', kind: 'recycler',
    name: 'EverLantern Trading Sdn. Bhd., Teluk Intan branch',
    address: 'Lot 2883, Jalan Raja Chulan, 36000 Teluk Intan',
    phone: '05-623 2325', tel: '+6056232325',
    url: 'https://docs.google.com/spreadsheets/d/13j7KzEubZrCwamMD9nY-sjXQZaOxwL3WSIxDp2MrTEc/edit', source: 'Community list',
  },
  {
    district: 'hulu-perak', districtName: 'Hulu Perak', kind: 'office',
    name: 'Majlis Daerah Gerik (district council)',
    address: '33300 Gerik',
    phone: '05-791 1686', tel: '+6057911686',
    url: 'http://www.gerik.gov.my/', source: 'Official website',
  },
  {
    district: 'kampar', districtName: 'Kampar', kind: 'recycler',
    name: 'RKH Oris Metal Trading',
    address: '61, Station Road, 31900 Kampar', accepts: 'Scrap metal',
    url: 'https://my170811-rkh-oris-metal-trading.contact.page/contact-details', source: 'Directory listing',
  },
  {
    district: 'kerian', districtName: 'Kerian', kind: 'office',
    name: 'Majlis Daerah Kerian (district council)',
    address: 'No 1, Wisma MDK, Jalan Padang, 34200 Parit Buntar',
    phone: '05-716 1228', tel: '+6057161228',
    url: 'https://www.mdkerian.gov.my/', source: 'Official website',
  },
  {
    district: 'kinta', districtName: 'Kinta', kind: 'recycler',
    name: 'Liang Metal Enterprise',
    address: '39, Persiaran Industri Lahat 7, Kawasan Perindustrian Rima, 31500 Lahat, Ipoh', accepts: 'Scrap metal, such as aluminium, steel, copper and iron',
    phone: '016-517 2090', tel: '+60165172090',
    url: 'https://liangmetal.com/contact-us/', source: 'Business website',
  },
  {
    district: 'kuala-kangsar', districtName: 'Kuala Kangsar', kind: 'office',
    name: 'Majlis Perbandaran Kuala Kangsar (municipal council)',
    address: 'Wisma MPKK, Jalan Sultan Nazrin Shah, 33000 Kuala Kangsar',
    phone: '05-776 3199', tel: '+6057763199',
    url: 'https://www.kualakangsar.gov.my/', source: 'Official website',
  },
  {
    district: 'larut-matang-dan-selama', districtName: 'Larut, Matang dan Selama', kind: 'recycler',
    name: 'Syarikat K. Pitchai',
    address: '49, Jalan Barrack, 34000 Taiping', accepts: 'Glass bottles, plastic, paper, drums and scrap metal (listing from 2022)',
    url: 'https://www.taiping.my/places/taiping/recycling/syarikat-k-pitchai/', source: 'Directory listing',
  },
  {
    district: 'manjung', districtName: 'Manjung', kind: 'office',
    name: 'Majlis Perbandaran Manjung (municipal council)',
    address: 'Jalan Pinang Raja, 32040 Seri Manjung',
    phone: '05-689 8800', tel: '+6056898800',
    url: 'https://www.mpm.gov.my/', source: 'Official website',
  },
  {
    district: 'muallim', districtName: 'Muallim', kind: 'office',
    name: 'Majlis Daerah Tanjong Malim (district council)',
    address: 'Bandar Behrang 2020, 35900 Tanjong Malim',
    phone: '05-456 3410', tel: '+6054563410',
    url: 'https://www.mdtm.gov.my/', source: 'Official website',
  },
  {
    district: 'perak-tengah', districtName: 'Perak Tengah', kind: 'office',
    name: 'Majlis Daerah Perak Tengah (district council)',
    address: 'Kompleks MDPT, 32610 Bandar Seri Iskandar',
    phone: '05-371 2088', tel: '+6053712088',
    url: 'https://www.mdpt.gov.my/', source: 'Official website',
  },
];

/** The entry of one district, or every district for the whole state. */
export function contactsFor(districtKey: string): DistrictContact[] {
  const one = DISTRICT_CONTACTS.filter((c) => c.district === districtKey);
  return one.length ? one : DISTRICT_CONTACTS;
}

/** Shown with an office entry, so it is not mistaken for a recycling centre. */
export const OFFICE_NOTE = 'No recycling centre could be verified in this district. Ask this office where to take recyclables.';

/** What can be done about requests that were not collected. */
export const NOT_COLLECTED_ACTIONS = [
  'Residents: list the pickup again with a time that suits collectors, or take the items to a recycler or drop-off point.',
  'Community groups: recruit collectors in the districts with the highest share of requests not collected.',
  'Councils and recyclers: arrange regular collection days or drop-off points in those districts.',
];

export const RECYCLERS_NOTE = `Details read on ${RECYCLERS_CHECKED} from each linked page; directory and community lists may be out of date. Visit or call only after confirming that the place still operates, what it accepts and whether it serves households. SnapPick is not affiliated with these organisations.`;

/** The advice and notes shown with the contacts, in the page's language (the contact details stay as published). */
export function recyclerNotes(lang: 'en' | 'ms') {
  if (lang === 'en') return { actions: NOT_COLLECTED_ACTIONS, office: OFFICE_NOTE, note: RECYCLERS_NOTE };
  return {
    actions: [
      'Penduduk: senaraikan semula kutipan dengan masa yang sesuai bagi pengutip, atau bawa barang ke pengitar semula atau pusat kutipan.',
      'Kumpulan komuniti: rekrut pengutip di daerah dengan bahagian permintaan tidak dikutip tertinggi.',
      'Majlis dan pengitar semula: aturkan hari kutipan tetap atau pusat kutipan di daerah tersebut.',
    ],
    office: 'Tiada pusat kitar semula dapat disahkan di daerah ini. Tanya pejabat ini ke mana hendak menghantar bahan kitar semula.',
    note: `Butiran dibaca pada ${RECYCLERS_CHECKED} daripada setiap halaman yang dipautkan; senarai direktori dan komuniti mungkin sudah lapuk. Lawati atau hubungi hanya selepas mengesahkan tempat itu masih beroperasi, apa yang diterimanya dan sama ada ia melayani isi rumah. SnapPick tiada kaitan dengan organisasi ini.`,
  };
}
