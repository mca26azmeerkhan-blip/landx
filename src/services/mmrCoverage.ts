export type MmrUrbanLocalBodyKind =
  | 'Municipal corporation'
  | 'Municipal council'
  | 'Nagar panchayat';

export interface MmrUrbanLocalBody {
  slug: string;
  name: string;
  kind: MmrUrbanLocalBodyKind;
  locationLevel: 'city' | 'administrative_area';
  /** Approximate public town/city-centre reference, never a jurisdiction boundary. */
  coordinates: { lat: number; lng: number };
  coordinateReferenceUrl: string;
}

/**
 * MMRDA's published urban local body list. Mumbai is represented by the
 * existing `mumbai` city node; the remaining 18 entries are seeded by
 * migration 0010. This directory contains names only, not market data.
 */
export const MMR_URBAN_LOCAL_BODIES: MmrUrbanLocalBody[] = [
  {
    slug: 'mumbai',
    name: 'Greater Mumbai',
    kind: 'Municipal corporation',
    locationLevel: 'city',
    coordinates: { lat: 19.0761, lng: 72.8775 },
    coordinateReferenceUrl: 'https://www.openstreetmap.org/?mlat=19.0761&mlon=72.8775#map=10/19.0761/72.8775',
  },
  {
    slug: 'thane',
    name: 'Thane',
    kind: 'Municipal corporation',
    locationLevel: 'administrative_area',
    coordinates: { lat: 19.1943, lng: 72.9702 },
    coordinateReferenceUrl: 'https://www.openstreetmap.org/?mlat=19.1943&mlon=72.9702#map=13/19.1943/72.9702',
  },
  {
    slug: 'kalyan-dombivli',
    name: 'Kalyan-Dombivli',
    kind: 'Municipal corporation',
    locationLevel: 'administrative_area',
    coordinates: { lat: 19.233, lng: 73.133 },
    coordinateReferenceUrl: 'https://www.openstreetmap.org/?mlat=19.2330&mlon=73.1330#map=13/19.2330/73.1330',
  },
  {
    slug: 'navi-mumbai',
    name: 'Navi Mumbai',
    kind: 'Municipal corporation',
    locationLevel: 'administrative_area',
    coordinates: { lat: 19.0368, lng: 73.0158 },
    coordinateReferenceUrl: 'https://www.openstreetmap.org/?mlat=19.0368&mlon=73.0158#map=13/19.0368/73.0158',
  },
  {
    slug: 'ulhasnagar',
    name: 'Ulhasnagar',
    kind: 'Municipal corporation',
    locationLevel: 'administrative_area',
    coordinates: { lat: 19.22, lng: 73.15 },
    coordinateReferenceUrl: 'https://www.openstreetmap.org/?mlat=19.2200&mlon=73.1500#map=13/19.2200/73.1500',
  },
  {
    slug: 'bhiwandi-nizampur',
    name: 'Bhiwandi-Nizampur',
    kind: 'Municipal corporation',
    locationLevel: 'administrative_area',
    coordinates: { lat: 19.3002, lng: 73.0588 },
    coordinateReferenceUrl: 'https://www.openstreetmap.org/?mlat=19.3002&mlon=73.0588#map=13/19.3002/73.0588',
  },
  {
    slug: 'vasai-virar',
    name: 'Vasai-Virar',
    kind: 'Municipal corporation',
    locationLevel: 'administrative_area',
    coordinates: { lat: 19.3919, lng: 72.8397 },
    coordinateReferenceUrl: 'https://www.openstreetmap.org/?mlat=19.3919&mlon=72.8397#map=13/19.3919/72.8397',
  },
  {
    slug: 'mira-bhayandar',
    name: 'Mira-Bhayandar',
    kind: 'Municipal corporation',
    locationLevel: 'administrative_area',
    coordinates: { lat: 19.297, lng: 72.8587 },
    coordinateReferenceUrl: 'https://www.openstreetmap.org/?mlat=19.2970&mlon=72.8587#map=13/19.2970/72.8587',
  },
  {
    slug: 'panvel',
    name: 'Panvel',
    kind: 'Municipal corporation',
    locationLevel: 'administrative_area',
    coordinates: { lat: 18.9895, lng: 73.1222 },
    coordinateReferenceUrl: 'https://www.openstreetmap.org/?mlat=18.9895&mlon=73.1222#map=13/18.9895/73.1222',
  },
  {
    slug: 'ambarnath',
    name: 'Ambarnath',
    kind: 'Municipal council',
    locationLevel: 'administrative_area',
    coordinates: { lat: 19.209, lng: 73.186 },
    coordinateReferenceUrl: 'https://www.openstreetmap.org/?mlat=19.2090&mlon=73.1860#map=13/19.2090/73.1860',
  },
  {
    slug: 'kulgaon-badlapur',
    name: 'Kulgaon-Badlapur',
    kind: 'Municipal council',
    locationLevel: 'administrative_area',
    coordinates: { lat: 19.15, lng: 73.262 },
    coordinateReferenceUrl: 'https://www.openstreetmap.org/?mlat=19.1500&mlon=73.2620#map=13/19.1500/73.2620',
  },
  {
    slug: 'matheran',
    name: 'Matheran',
    kind: 'Municipal council',
    locationLevel: 'administrative_area',
    coordinates: { lat: 18.9866, lng: 73.2679 },
    coordinateReferenceUrl: 'https://www.openstreetmap.org/?mlat=18.9866&mlon=73.2679#map=13/18.9866/73.2679',
  },
  {
    slug: 'karjat',
    name: 'Karjat',
    kind: 'Municipal council',
    locationLevel: 'administrative_area',
    coordinates: { lat: 18.9167, lng: 73.33 },
    coordinateReferenceUrl: 'https://www.openstreetmap.org/?mlat=18.9167&mlon=73.3300#map=13/18.9167/73.3300',
  },
  {
    slug: 'khopoli',
    name: 'Khopoli',
    kind: 'Municipal council',
    locationLevel: 'administrative_area',
    coordinates: { lat: 18.789, lng: 73.343 },
    coordinateReferenceUrl: 'https://www.openstreetmap.org/?mlat=18.7890&mlon=73.3430#map=13/18.7890/73.3430',
  },
  {
    slug: 'pen',
    name: 'Pen',
    kind: 'Municipal council',
    locationLevel: 'administrative_area',
    coordinates: { lat: 18.7362, lng: 73.095 },
    coordinateReferenceUrl: 'https://www.openstreetmap.org/?mlat=18.7362&mlon=73.0950#map=13/18.7362/73.0950',
  },
  {
    slug: 'uran',
    name: 'Uran',
    kind: 'Municipal council',
    locationLevel: 'administrative_area',
    coordinates: { lat: 18.8808, lng: 72.9386 },
    coordinateReferenceUrl: 'https://www.openstreetmap.org/?mlat=18.8808&mlon=72.9386#map=13/18.8808/72.9386',
  },
  {
    slug: 'alibag',
    name: 'Alibag',
    kind: 'Municipal council',
    locationLevel: 'administrative_area',
    coordinates: { lat: 18.6438, lng: 72.8731 },
    coordinateReferenceUrl: 'https://www.openstreetmap.org/?mlat=18.6438&mlon=72.8731#map=13/18.6438/72.8731',
  },
  {
    slug: 'palghar',
    name: 'Palghar',
    kind: 'Municipal council',
    locationLevel: 'administrative_area',
    coordinates: { lat: 19.6967, lng: 72.7695 },
    coordinateReferenceUrl: 'https://www.openstreetmap.org/?mlat=19.6967&mlon=72.7695#map=13/19.6967/72.7695',
  },
  {
    slug: 'khalapur',
    name: 'Khalapur',
    kind: 'Nagar panchayat',
    locationLevel: 'administrative_area',
    coordinates: { lat: 18.8298, lng: 73.2836 },
    coordinateReferenceUrl: 'https://www.openstreetmap.org/?mlat=18.8298&mlon=73.2836#map=13/18.8298/73.2836',
  },
];
