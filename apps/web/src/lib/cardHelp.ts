import type { DistrictSummary, KeyNumbers } from './selectors';
import { formatPct, titleCase } from './selectors';
import { materialName } from '@/i18n/core';

/** Everything an explanation may mention. All of it is already published, aggregate and suppression-checked. */
export interface HelpContext {
  where: string;
  isState: boolean;
  periodLabel: string;
  k: KeyNumbers;
  summaries: DistrictSummary[];
  materials: { name: string; items: number; share: number }[];
  series: { label: string; completed: number | null }[];
}

export type HelpId = 'completed' | 'households' | 'items' | 'rate' | 'map' | 'side' | 'monthly' | 'materials' | 'districts' | 'unclaimed';

const HIDDEN = 'Fewer than 5 households took part here, so the figure is hidden to protect privacy.';

export function explainCard(id: HelpId, c: HelpContext, lang: 'en' | 'ms' = 'en'): string {
  if (lang === 'ms') return explainMalay(id, c);
  const { k, where } = c;
  const span = c.periodLabel.toLowerCase();
  switch (id) {
    case 'completed':
      return k.suppressed
        ? `This counts pickups that finished. ${HIDDEN}`
        : `This counts pickups that finished in ${where} (${span}): the collector handed in a proof photo and the pickup was confirmed or completed on its own. Right now that is ${k.completed} out of ${k.requested} requests that reached an end.`;
    case 'households':
      return k.suppressed
        ? `This counts different households that asked for a pickup. ${HIDDEN}`
        : `This is how many different households asked for a pickup in ${where} (${span}). One household is counted once, however many times it asked. Now: ${k.households}.`;
    case 'items':
      return k.suppressed
        ? `This counts items in finished pickups. ${HIDDEN}`
        : `This adds up the items listed in the pickups that were completed in ${where} (${span}), such as bottles, boxes and cans. Now: ${k.items.toLocaleString('en-GB')}. These are counts from the requests, not weights.`;
    case 'rate':
      return k.suppressed
        ? `This compares finished pickups with all requests. ${HIDDEN}`
        : `Of the requests that ended in ${where} (${span}), ${formatPct(k.rate)} were completed. The rest expired, could not be collected, or were cancelled by the resident.${k.medianHours !== null ? ` Half of the claimed pickups were claimed within ${k.medianHours} hours.` : ''}`;
    case 'map':
      return `Each district is shaded by completed pickups: the lighter the colour, the fewer, and the darker, the more. Click a district to filter the whole page to it. Districts with fewer than 5 households stay a pale neutral colour, because their numbers are hidden.`;
    case 'side': {
      if (c.isState) {
        const top = c.summaries.find((s) => !s.suppressed && s.completed > 0);
        return `This ranks the districts with the most completed pickups (${span}).${top ? ` ${top.name} leads with ${top.completed}.` : ''} Click a name to look at that district.`;
      }
      return `This is the summary for ${where} (${span}): requests, completed pickups, requests nobody collected, and households taking part.`;
    }
    case 'monthly': {
      const shown = c.series.filter((s) => s.completed !== null);
      const best = shown.reduce<{ label: string; completed: number | null } | null>((b, s) => (b === null || (s.completed ?? 0) > (b.completed ?? 0) ? s : b), null);
      return `This line shows the pickups completed in ${where} in each month (always whole months, even when the chosen dates start or end inside one), so you can see whether participation is growing.${best && best.completed ? ` The busiest month shown is ${best.label} with ${best.completed}.` : ''} The latest month is marked "so far" because it is not finished yet.`;
    }
    case 'materials': {
      const top = c.materials[0];
      return `This shows which materials were in completed pickups in ${where} (${span}), shared by item count.${top ? ` ${titleCase(top.name)} is the biggest at ${formatPct(top.share)}.` : ''} It helps collectors and councils know what to expect.`;
    }
    case 'districts':
      return `Same ranking as the map, as bars: completed pickups for every district (${span}). Rows saying "Not enough data" have fewer than 5 households, so their numbers are hidden. Click a bar to focus the page on that district.`;
    case 'unclaimed': {
      const worst = [...c.summaries].filter((s) => !s.suppressed && s.unclaimedShare !== null).sort((a, b) => (b.unclaimedShare ?? 0) - (a.unclaimedShare ?? 0))[0];
      return `This is the share of requests that were not collected: they expired, or the collector could not collect them. Requests the resident cancelled are not counted here. A high share suggests the area needs more collectors. Below are things that can be done and where to turn in the district.${worst && worst.unclaimedShare ? ` Highest now: ${worst.name} at ${formatPct(worst.unclaimedShare)} (${worst.unclaimed} of ${worst.requested}).` : ''}`;
    }
  }
}

const HIDDEN_MS = 'Kurang daripada 5 isi rumah menyertai di sini, jadi angka disembunyikan untuk melindungi privasi.';

function explainMalay(id: HelpId, c: HelpContext): string {
  const { k, where } = c;
  const span = c.periodLabel.toLowerCase();
  switch (id) {
    case 'completed':
      return k.suppressed
        ? `Ini mengira kutipan yang selesai. ${HIDDEN_MS}`
        : `Ini mengira kutipan yang selesai di ${where} (${span}): pengutip telah menghantar foto bukti dan kutipan disahkan atau selesai sendiri. Sekarang ${k.completed} daripada ${k.requested} permintaan yang sudah berakhir.`;
    case 'households':
      return k.suppressed
        ? `Ini mengira isi rumah berbeza yang meminta kutipan. ${HIDDEN_MS}`
        : `Ini bilangan isi rumah berbeza yang meminta kutipan di ${where} (${span}). Satu isi rumah dikira sekali, tidak kira berapa kali ia meminta. Sekarang: ${k.households}.`;
    case 'items':
      return k.suppressed
        ? `Ini mengira item dalam kutipan yang selesai. ${HIDDEN_MS}`
        : `Ini jumlah item yang disenaraikan dalam kutipan selesai di ${where} (${span}), seperti botol, kotak dan tin. Sekarang: ${k.items.toLocaleString('ms-MY')}. Ini bilangan daripada permintaan, bukan berat.`;
    case 'rate':
      return k.suppressed
        ? `Ini membandingkan kutipan selesai dengan semua permintaan. ${HIDDEN_MS}`
        : `Daripada permintaan yang berakhir di ${where} (${span}), ${formatPct(k.rate)} telah selesai. Selebihnya tamat tempoh, tidak dapat dikutip, atau dibatalkan oleh penduduk.${k.medianHours !== null ? ` Separuh daripada kutipan yang dituntut telah dituntut dalam ${k.medianHours} jam.` : ''}`;
    case 'map':
      return 'Setiap daerah diwarnakan mengikut kutipan selesai: warna cerah bermaksud lebih sedikit, warna gelap lebih banyak. Klik satu daerah untuk menapis seluruh halaman kepadanya. Daerah dengan kurang daripada 5 isi rumah kekal berwarna neutral kerana angkanya disembunyikan.';
    case 'side': {
      if (c.isState) {
        const top = c.summaries.find((s) => !s.suppressed && s.completed > 0);
        return `Ini menyusun daerah dengan kutipan selesai terbanyak (${span}).${top ? ` ${top.name} mendahului dengan ${top.completed}.` : ''} Klik nama untuk melihat daerah itu.`;
      }
      return `Ini ringkasan untuk ${where} (${span}): permintaan, kutipan selesai, permintaan yang tidak dikutip dan isi rumah yang menyertai.`;
    }
    case 'monthly': {
      const shown = c.series.filter((s) => s.completed !== null);
      const best = shown.reduce<{ label: string; completed: number | null } | null>((b, s) => (b === null || (s.completed ?? 0) > (b.completed ?? 0) ? s : b), null);
      return `Garisan ini menunjukkan kutipan selesai di ${where} bagi setiap bulan (sentiasa bulan penuh), supaya anda dapat melihat sama ada penyertaan meningkat.${best && best.completed ? ` Bulan paling sibuk ialah ${best.label} dengan ${best.completed}.` : ''} Bulan terkini ditanda "setakat ini" kerana ia belum tamat.`;
    }
    case 'materials': {
      const top = c.materials[0];
      return `Ini menunjukkan bahan dalam kutipan selesai di ${where} (${span}), dibahagikan mengikut bilangan item.${top ? ` ${materialName('ms', top.name)} paling banyak, iaitu ${formatPct(top.share)}.` : ''} Ia membantu pengutip dan majlis mengetahui apa yang dijangka.`;
    }
    case 'districts':
      return `Susunan yang sama seperti peta, dalam bentuk bar: kutipan selesai bagi setiap daerah (${span}). Baris "Data tidak mencukupi" mempunyai kurang daripada 5 isi rumah, jadi angkanya disembunyikan. Klik bar untuk menumpukan halaman pada daerah itu.`;
    case 'unclaimed': {
      const worst = [...c.summaries].filter((s) => !s.suppressed && s.unclaimedShare !== null).sort((a, b) => (b.unclaimedShare ?? 0) - (a.unclaimedShare ?? 0))[0];
      return `Ini bahagian permintaan yang tidak dikutip: ia tamat tempoh, atau pengutip tidak dapat mengutipnya. Permintaan yang dibatalkan penduduk tidak dikira. Bahagian yang tinggi menunjukkan kawasan itu memerlukan lebih ramai pengutip. Di bawah ialah perkara yang boleh dibuat dan tempat dirujuk di daerah itu.${worst && worst.unclaimedShare ? ` Tertinggi sekarang: ${worst.name} pada ${formatPct(worst.unclaimedShare)} (${worst.unclaimed} daripada ${worst.requested}).` : ''}`;
    }
  }
}
