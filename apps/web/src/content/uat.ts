import type { Lang } from '@/i18n/core';

/**
 * The User Acceptance Testing form (one form for every role) and the System Usability Scale (SUS).
 * The English SUS items are the standard wording (Brooke, 1996). The Malay items are a careful translation made for
 * this project; they are not the published, validated Malay SUS. Keep the item order: odd items are positive, even
 * items negative, and the admin scores them that way. Task and statement ids are stored with each answer, so never
 * reuse an id for a different question.
 */
export type Role = 'resident' | 'collector' | 'dashboard_viewer';

export const ROLES: Role[] = ['resident', 'collector', 'dashboard_viewer'];

type Text = Record<Lang, string>;

export const ROLE_LABEL: Record<Role, Text> = {
  resident: { en: 'Resident (I recycle at home)', ms: 'Penduduk (saya kitar semula di rumah)' },
  collector: { en: 'Collector (I collect recyclables)', ms: 'Pengutip (saya mengutip bahan kitar semula)' },
  dashboard_viewer: { en: 'Dashboard viewer (council, community or researcher)', ms: 'Pengguna papan pemuka (majlis, komuniti atau penyelidik)' },
};

export const TASKS: { id: string; roles: Role[]; text: Text }[] = [
  { id: 'R1', roles: ['resident', 'collector'], text: { en: 'Scan an item and read the result', ms: 'Imbas satu item dan baca keputusannya' } },
  { id: 'R2', roles: ['resident'], text: { en: 'Follow the preparation guide', ms: 'Ikut panduan penyediaan' } },
  { id: 'R3', roles: ['resident'], text: { en: 'Request a pickup', ms: 'Buat permintaan kutipan' } },
  { id: 'R4', roles: ['resident'], text: { en: 'Confirm and rate a pickup', ms: 'Sahkan dan nilai satu kutipan' } },
  { id: 'R5', roles: ['resident', 'collector'], text: { en: 'Change a setting in Profile (language or Photo Backup)', ms: 'Tukar tetapan dalam Profil (bahasa atau Sandaran Foto)' } },
  { id: 'C1', roles: ['collector'], text: { en: 'Find an open pickup on the map', ms: 'Cari kutipan terbuka di peta' } },
  { id: 'C2', roles: ['collector'], text: { en: 'Claim and start a pickup', ms: 'Tuntut dan mulakan satu kutipan' } },
  { id: 'C3', roles: ['collector'], text: { en: 'Complete it with a proof photo', ms: 'Selesaikannya dengan foto bukti' } },
  { id: 'D1', roles: ['dashboard_viewer'], text: { en: 'Find the figures for one district', ms: 'Cari angka bagi satu daerah' } },
  { id: 'D2', roles: ['dashboard_viewer'], text: { en: 'Change the time period', ms: 'Tukar tempoh masa' } },
  { id: 'D3', roles: ['dashboard_viewer'], text: { en: 'Open a card’s “?” explanation', ms: 'Buka penerangan “?” pada satu kad' } },
  { id: 'D4', roles: ['dashboard_viewer'], text: { en: 'Preview the report', ms: 'Pratonton laporan' } },
];

export const ACCEPTANCE: { id: string; roles: Role[]; text: Text }[] = [
  { id: 'A1', roles: ['resident', 'collector'], text: { en: 'The app helps me know which items can be recycled.', ms: 'Aplikasi ini membantu saya mengetahui item yang boleh dikitar semula.' } },
  { id: 'A2', roles: ['resident'], text: { en: 'Requesting a pickup is straightforward.', ms: 'Membuat permintaan kutipan adalah mudah.' } },
  { id: 'A3', roles: ['resident'], text: { en: 'I trust that my address stays private.', ms: 'Saya percaya alamat saya kekal sulit.' } },
  { id: 'A4', roles: ['collector'], text: { en: 'The map makes it practical to find and complete pickups.', ms: 'Peta memudahkan saya mencari dan menyelesaikan kutipan.' } },
  { id: 'A5', roles: ['dashboard_viewer'], text: { en: 'The dashboard shows Perak’s recycling activity clearly.', ms: 'Papan pemuka menunjukkan aktiviti kitar semula Perak dengan jelas.' } },
  { id: 'A6', roles: ['resident', 'collector', 'dashboard_viewer'], text: { en: 'I would use SnapPick again.', ms: 'Saya akan menggunakan SnapPick lagi.' } },
  { id: 'A7', roles: ['resident', 'collector', 'dashboard_viewer'], text: { en: 'I would recommend SnapPick to others.', ms: 'Saya akan mengesyorkan SnapPick kepada orang lain.' } },
];

export const SUS_ITEMS: Text[] = [
  { en: 'I think that I would like to use this system frequently.', ms: 'Saya rasa saya ingin menggunakan sistem ini dengan kerap.' },
  { en: 'I found the system unnecessarily complex.', ms: 'Saya dapati sistem ini terlalu rumit tanpa sebab.' },
  { en: 'I thought the system was easy to use.', ms: 'Saya rasa sistem ini mudah digunakan.' },
  { en: 'I think that I would need the support of a technical person to be able to use this system.', ms: 'Saya rasa saya memerlukan bantuan orang teknikal untuk menggunakan sistem ini.' },
  { en: 'I found the various functions in this system were well integrated.', ms: 'Saya dapati pelbagai fungsi dalam sistem ini disepadukan dengan baik.' },
  { en: 'I thought there was too much inconsistency in this system.', ms: 'Saya rasa terdapat terlalu banyak ketidakselarasan dalam sistem ini.' },
  { en: 'I would imagine that most people would learn to use this system very quickly.', ms: 'Saya bayangkan kebanyakan orang akan belajar menggunakan sistem ini dengan cepat.' },
  { en: 'I found the system very cumbersome to use.', ms: 'Saya dapati sistem ini sangat menyusahkan untuk digunakan.' },
  { en: 'I felt very confident using the system.', ms: 'Saya berasa sangat yakin semasa menggunakan sistem ini.' },
  { en: 'I needed to learn a lot of things before I could get going with this system.', ms: 'Saya perlu belajar banyak perkara sebelum saya boleh mula menggunakan sistem ini.' },
];

/** SUS score from ten answers of 1 to 5: odd items (answer - 1), even items (5 - answer), sum times 2.5. */
export function susScore(answers: number[]): number | null {
  if (answers.length !== 10 || answers.some((a) => !Number.isInteger(a) || a < 1 || a > 5)) return null;
  return answers.reduce((sum, a, i) => sum + (i % 2 === 0 ? a - 1 : 5 - a), 0) * 2.5;
}
