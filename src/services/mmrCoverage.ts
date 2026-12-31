export type MmrUrbanLocalBodyKind =
  | 'Municipal corporation'
  | 'Municipal council'
  | 'Nagar panchayat';

export interface MmrUrbanLocalBody {
  slug: string;
  name: string;
  kind: MmrUrbanLocalBodyKind;
  locationLevel: 'city' | 'administrative_area';
}

/**
 * MMRDA's published urban local body list. Mumbai is represented by the
 * existing `mumbai` city node; the remaining 18 entries are seeded by
 * migration 0010. This directory contains names only, not market data.
 */
export const MMR_URBAN_LOCAL_BODIES: MmrUrbanLocalBody[] = [
  { slug: 'mumbai', name: 'Greater Mumbai', kind: 'Municipal corporation', locationLevel: 'city' },
  { slug: 'thane', name: 'Thane', kind: 'Municipal corporation', locationLevel: 'administrative_area' },
  {
    slug: 'kalyan-dombivli',
    name: 'Kalyan-Dombivli',
    kind: 'Municipal corporation',
    locationLevel: 'administrative_area',
  },
  {
    slug: 'navi-mumbai',
    name: 'Navi Mumbai',
    kind: 'Municipal corporation',
    locationLevel: 'administrative_area',
  },
  { slug: 'ulhasnagar', name: 'Ulhasnagar', kind: 'Municipal corporation', locationLevel: 'administrative_area' },
  {
    slug: 'bhiwandi-nizampur',
    name: 'Bhiwandi-Nizampur',
    kind: 'Municipal corporation',
    locationLevel: 'administrative_area',
  },
  {
    slug: 'vasai-virar',
    name: 'Vasai-Virar',
    kind: 'Municipal corporation',
    locationLevel: 'administrative_area',
  },
  {
    slug: 'mira-bhayandar',
    name: 'Mira-Bhayandar',
    kind: 'Municipal corporation',
    locationLevel: 'administrative_area',
  },
  { slug: 'panvel', name: 'Panvel', kind: 'Municipal corporation', locationLevel: 'administrative_area' },
  { slug: 'ambarnath', name: 'Ambarnath', kind: 'Municipal council', locationLevel: 'administrative_area' },
  {
    slug: 'kulgaon-badlapur',
    name: 'Kulgaon-Badlapur',
    kind: 'Municipal council',
    locationLevel: 'administrative_area',
  },
  { slug: 'matheran', name: 'Matheran', kind: 'Municipal council', locationLevel: 'administrative_area' },
  { slug: 'karjat', name: 'Karjat', kind: 'Municipal council', locationLevel: 'administrative_area' },
  { slug: 'khopoli', name: 'Khopoli', kind: 'Municipal council', locationLevel: 'administrative_area' },
  { slug: 'pen', name: 'Pen', kind: 'Municipal council', locationLevel: 'administrative_area' },
  { slug: 'uran', name: 'Uran', kind: 'Municipal council', locationLevel: 'administrative_area' },
  { slug: 'alibag', name: 'Alibag', kind: 'Municipal council', locationLevel: 'administrative_area' },
  { slug: 'palghar', name: 'Palghar', kind: 'Municipal council', locationLevel: 'administrative_area' },
  { slug: 'khalapur', name: 'Khalapur', kind: 'Nagar panchayat', locationLevel: 'administrative_area' },
];
