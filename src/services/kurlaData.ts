import type {
  ConnectivityPoiRecord,
  GeoHierarchyNode,
  MarketObservationRecord,
  VerifiedRoadRecord,
} from '@/types/kurla';

/**
 * Verified geographical hierarchy for the Kurla East & Kurla West pilot.
 * Every locality, neighbourhood, road, landmark, and coordinate comes from
 * verified public spatial references (OpenStreetMap ODbL / BMC L-Ward).
 * No synthetic addresses, fabricated RERA numbers, or invented live prices are used.
 */
export const KURLA_GEO_HIERARCHY: GeoHierarchyNode[] = [
  {
    slug: 'mmr',
    parentSlug: null,
    name: 'Mumbai Metropolitan Region',
    level: 'mmr',
    wardCode: null,
    coordinates: { lat: 19.076, lng: 72.8777 },
    overview: 'Greater Mumbai metropolitan corridor spanning Mumbai, Navi Mumbai, Thane, and adjoining growth nodes.',
    sourceAttribution: 'MMRDA Regional Reference',
    isBoundaryVerified: false,
  },
  {
    slug: 'mumbai',
    parentSlug: 'mmr',
    name: 'Mumbai',
    level: 'city',
    wardCode: null,
    coordinates: { lat: 19.076, lng: 72.8777 },
    overview: 'Island City and Mumbai Suburban districts under Brihanmumbai Municipal Corporation (BMC) jurisdiction.',
    sourceAttribution: 'BMC Municipal Reference',
    isBoundaryVerified: false,
  },
  {
    slug: 'bmc-l-ward',
    parentSlug: 'mumbai',
    name: 'BMC L Ward (Kurla Administrative Area)',
    level: 'administrative_area',
    wardCode: 'L',
    coordinates: { lat: 19.0712, lng: 72.8685 },
    overview:
      'Municipal L Ward administering Kurla East, Kurla West, Kalina border, Sakinaka, and Chandivali corridors.',
    sourceAttribution: 'BMC Disaster Management / L-Ward Public Reference',
    isBoundaryVerified: false,
  },
  {
    slug: 'kurla',
    parentSlug: 'bmc-l-ward',
    name: 'Kurla',
    level: 'locality',
    wardCode: 'L',
    coordinates: { lat: 19.0726, lng: 72.8845 },
    overview:
      'Central Mumbai multimodal hub divided by the Central Railway line into Kurla East (Nehru Nagar / LTT) and Kurla West (LBS Marg / BKC adjunct).',
    sourceAttribution: 'OpenStreetMap ODbL / BMC L-Ward Reference',
    isBoundaryVerified: false,
  },
  {
    slug: 'kurla-east',
    parentSlug: 'kurla',
    name: 'Kurla East',
    level: 'sub_locality',
    wardCode: 'L',
    coordinates: { lat: 19.0643, lng: 72.8847 },
    overview:
      'Eastern Kurla residential and redevelopment belt anchored by Nehru Nagar, Kamgar Nagar, Qureshi Nagar, S.G. Barve Marg, Tilak Nagar border, and Lokmanya Tilak Terminus (LTT).',
    sourceAttribution: 'OpenStreetMap ODbL / BMC L-Ward',
    isBoundaryVerified: false,
    corridorBounds: [
      [19.058, 72.874],
      [19.058, 72.906],
      [19.082, 72.906],
      [19.082, 72.874],
    ],
  },
  {
    slug: 'kurla-west',
    parentSlug: 'kurla',
    name: 'Kurla West',
    level: 'sub_locality',
    wardCode: 'L',
    coordinates: { lat: 19.0755, lng: 72.879 },
    overview:
      'Western Kurla commercial-residential corridor spanning LBS Marg, CST Road / SCLR, Bail Bazar, Kirol Road, and BKC-adjacent office campuses.',
    sourceAttribution: 'OpenStreetMap ODbL / BMC L-Ward',
    isBoundaryVerified: false,
    corridorBounds: [
      [19.067, 72.865],
      [19.067, 72.896],
      [19.089, 72.896],
      [19.089, 72.865],
    ],
  },
  {
    slug: 'nehru-nagar-kurla-east',
    parentSlug: 'kurla-east',
    name: 'Nehru Nagar',
    level: 'neighbourhood',
    wardCode: 'L',
    coordinates: { lat: 19.065, lng: 72.887 },
    overview:
      'Established residential neighbourhood in Kurla East featuring cooperative society redevelopment clusters and proximity to Kurla & Tilak Nagar stations.',
    sourceAttribution: 'OpenStreetMap ODbL / BMC L-Ward',
    isBoundaryVerified: false,
  },
  {
    slug: 'kamgar-nagar-kurla-east',
    parentSlug: 'kurla-east',
    name: 'Kamgar Nagar',
    level: 'neighbourhood',
    wardCode: 'L',
    coordinates: { lat: 19.0675, lng: 72.891 },
    overview:
      'Kurla East residential micro-market located near S.G. Barve Marg, Nehru Nagar, and LTT rail approach.',
    sourceAttribution: 'OpenStreetMap ODbL',
    isBoundaryVerified: false,
  },
  {
    slug: 'qureshi-nagar-kurla-east',
    parentSlug: 'kurla-east',
    name: 'Qureshi Nagar',
    level: 'neighbourhood',
    wardCode: 'L',
    coordinates: { lat: 19.0606, lng: 72.8766 },
    overview:
      'Southern Kurla East mixed residential and small commercial neighbourhood adjacent to Chunabhatti and Eastern Express Highway approaches.',
    sourceAttribution: 'OpenStreetMap ODbL',
    isBoundaryVerified: false,
  },
  {
    slug: 'tilak-nagar-kurla-east',
    parentSlug: 'kurla-east',
    name: 'Tilak Nagar (Kurla East Border)',
    level: 'neighbourhood',
    wardCode: 'L',
    coordinates: { lat: 19.0658, lng: 72.8899 },
    overview:
      'Harbour Line station catchment along the Kurla East–Chembur boundary with residential societies and local retail.',
    sourceAttribution: 'OpenStreetMap ODbL / Harbour Line Reference',
    isBoundaryVerified: false,
  },
  {
    slug: 'bail-bazar-kurla-west',
    parentSlug: 'kurla-west',
    name: 'Bail Bazar',
    level: 'neighbourhood',
    wardCode: 'L',
    coordinates: { lat: 19.077, lng: 72.877 },
    overview:
      'High-activity commercial and residential node along LBS Marg in Kurla West.',
    sourceAttribution: 'OpenStreetMap ODbL',
    isBoundaryVerified: false,
  },
  {
    slug: 'kalina-kurla-west-border',
    parentSlug: 'kurla-west',
    name: 'Kalina / Vidyanagari Border',
    level: 'neighbourhood',
    wardCode: 'L',
    coordinates: { lat: 19.0733, lng: 72.8672 },
    overview:
      'Western boundary linking Kurla West with CST Road, University of Mumbai Vidyanagari campus, and BKC northern approaches.',
    sourceAttribution: 'OpenStreetMap ODbL',
    isBoundaryVerified: false,
  },
  {
    slug: 'kirol-vidyavihar-west',
    parentSlug: 'kurla-west',
    name: 'Kirol / Vidyavihar West Belt',
    level: 'neighbourhood',
    wardCode: 'L',
    coordinates: { lat: 19.0819, lng: 72.8939 },
    overview:
      'Mixed-use residential, educational, and retail belt along Kirol Road near LBS Marg and Vidyavihar boundary.',
    sourceAttribution: 'OpenStreetMap ODbL',
    isBoundaryVerified: false,
  },
];

export const KURLA_VERIFIED_ROADS: VerifiedRoadRecord[] = [
  {
    slug: 'lbs-marg-kurla',
    name: 'LBS Marg (Lal Bahadur Shastri Marg)',
    subLocalitySlug: 'kurla-west',
    classification: 'Primary Arterial Corridor',
    approxCoords: { lat: 19.085, lng: 72.889 },
    sourceAttribution: 'OpenStreetMap ODbL',
  },
  {
    slug: 'cst-road-sclr',
    name: 'CST Road / Santacruz–Chembur Link Road (SCLR)',
    subLocalitySlug: 'kurla-west',
    classification: 'East–West Arterial & BKC Connector',
    approxCoords: { lat: 19.0765, lng: 72.868 },
    sourceAttribution: 'OpenStreetMap ODbL',
  },
  {
    slug: 'sg-barve-marg',
    name: 'S.G. Barve Marg',
    subLocalitySlug: 'kurla-east',
    classification: 'Kurla East–West Main Connector',
    approxCoords: { lat: 19.071, lng: 72.885 },
    sourceAttribution: 'OpenStreetMap ODbL',
  },
  {
    slug: 'kirol-road',
    name: 'Kirol Road',
    subLocalitySlug: 'kurla-west',
    classification: 'Sub-arterial Mixed-Use Street',
    approxCoords: { lat: 19.0819, lng: 72.8939 },
    sourceAttribution: 'OpenStreetMap ODbL',
  },
];

export const KURLA_CONNECTIVITY_POIS: ConnectivityPoiRecord[] = [
  {
    id: 'poi-ltt',
    name: 'Lokmanya Tilak Terminus (LTT)',
    subLocalitySlug: 'kurla-east',
    category: 'Rail Transit',
    approxCoords: { lat: 19.0806, lng: 72.905 },
    notes: 'Major long-distance Central Railway railhead in Kurla East.',
    sourceAttribution: 'Central Railway / OpenStreetMap ODbL',
  },
  {
    id: 'poi-tilak-nagar-stn',
    name: 'Tilak Nagar Harbour Line Station',
    subLocalitySlug: 'kurla-east',
    category: 'Rail Transit',
    approxCoords: { lat: 19.0658, lng: 72.8899 },
    notes: 'Suburban Harbour Line rail access serving Kurla East & Nehru Nagar.',
    sourceAttribution: 'Central Railway / OpenStreetMap ODbL',
  },
  {
    id: 'poi-bmc-l-ward',
    name: 'BMC L Ward Office',
    subLocalitySlug: 'kurla-west',
    category: 'Civic / Admin',
    approxCoords: { lat: 19.0712, lng: 72.8685 },
    notes: 'Municipal administrative office for Kurla East and Kurla West.',
    sourceAttribution: 'BMC L-Ward Public Reference',
  },
  {
    id: 'poi-equinox',
    name: 'Equinox Business Park (LBS Marg / BKC Adjunct)',
    subLocalitySlug: 'kurla-west',
    category: 'Commercial Hub',
    approxCoords: { lat: 19.0714, lng: 72.8763 },
    notes: 'Commercial office cluster near BKC–LBS Marg junction.',
    sourceAttribution: 'Public Spatial Reference',
  },
  {
    id: 'poi-phoenix',
    name: 'Phoenix Marketcity (LBS Marg)',
    subLocalitySlug: 'kurla-west',
    category: 'Commercial Hub',
    approxCoords: { lat: 19.0863, lng: 72.8887 },
    notes: 'Major regional retail and commercial hub along LBS Marg, Kurla West.',
    sourceAttribution: 'Public Spatial Reference',
  },
];

/**
 * GENUINE VERIFIED OBSERVATIONS:
 * Intentionally empty at bootstrap until an Admin imports and approves real IGR / e-ASR /
 * NHB RESIDEX / MahaRERA CSV observations. LANDX never masquerades synthetic numbers as live market history.
 */
export const INITIAL_VERIFIED_OBSERVATIONS: MarketObservationRecord[] = [];
