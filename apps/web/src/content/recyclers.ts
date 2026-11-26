/**
 * Where people in Perak can take recyclables, shown with "Requests not collected" on the dashboard and in the report.
 *
 * Only organisations whose contact details were read on the linked page are listed (checked on the date below). Business
 * contacts only: no personal names or staff mobile numbers. SnapPick has no arrangement with any of them, and the pages do
 * not all say that households are served, so readers are told to call first. Check the links again before relying on them.
 */
export const RECYCLERS_CHECKED = '26 November 2026';

export interface Recycler {
  name: string;
  area: string;
  accepts: string;
  /** As people read it. */
  phone: string;
  /** For the tel: link, digits with country code. */
  tel: string;
  /** The page the details were read on. */
  url: string;
  source: string;
}

export const RECYCLERS: Recycler[] = [
  {
    name: 'Liang Metal Enterprise',
    area: 'Lahat, Ipoh',
    accepts: 'Scrap metal, such as aluminium, steel, copper and iron',
    phone: '016-517 2090 or 010-372 2090',
    tel: '+60165172090',
    url: 'https://liangmetal.com/contact-us/',
    source: 'liangmetal.com',
  },
  {
    name: 'Ipoh S.Y. Recycle Plastic Sdn. Bhd.',
    area: 'Pusing, Kinta',
    accepts: 'Plastic scrap (HDPE, LDPE, PP)',
    phone: '05-363 3668',
    tel: '+6053633668',
    url: 'https://ipohsy.com/contact-us/',
    source: 'ipohsy.com',
  },
  {
    name: 'K.S. Secondary Fibre Supplier Sdn. Bhd.',
    area: 'Menglembu, Ipoh',
    accepts: 'Used drink cartons (a listed Tetra Pak drop-off point)',
    phone: '05-282 2923',
    tel: '+6052822923',
    url: 'https://www.recycle-easy.com.my/drop-of-point/',
    source: 'recycle-easy.com.my',
  },
  {
    name: 'Majlis Bandaraya Ipoh (city council)',
    area: 'Ipoh',
    accepts: 'General enquiries, for example about council recycling centres',
    phone: '05-208 3333',
    tel: '+6052083333',
    url: 'https://www.mbi.gov.my/hubungi/alamat-dan-peta',
    source: 'mbi.gov.my',
  },
];

/** What can be done about requests that were not collected. */
export const NOT_COLLECTED_ACTIONS = [
  'Residents: list the pickup again with a time that suits collectors, or take the items to a recycler or drop-off point.',
  'Community groups: recruit collectors in the districts with the highest share of requests not collected.',
  'Councils and recyclers: arrange regular collection days or drop-off points in those districts.',
];

export const RECYCLERS_NOTE = `Contact details read on ${RECYCLERS_CHECKED} from each linked page. Call first to confirm what is accepted and whether households are served. SnapPick is not affiliated with these organisations. No verified glass collector was found.`;
