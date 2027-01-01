import { getSupabaseClient } from '@/lib/supabase';
import { MMR_URBAN_LOCAL_BODIES } from '@/services/mmrCoverage';
import type { AreaBasis, AreaUnit, MmrRegion, PropertyCategory } from '@/types/market';
import type { ListingIntent, ListingStatus, PropertyFilterState, PropertyListing, SellerType } from '@/types/property';

export interface DbPropertyImage {
  id: string;
  propertyId: string;
  storagePath: string;
  publicUrl: string;
  caption: string;
}

export interface DbPropertyDocument {
  id: string;
  propertyId: string;
  documentType: string;
  storagePath: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  reviewStatus: string;
  createdAt: string;
}

export interface DbPrivatePropertyDetails {
  propertyId: string;
  exactAddress: string;
  unitNumber: string | null;
}

const REGION_BY_GEO_SLUG: Record<string, MmrRegion> = {
  'kurla-east': 'Mumbai',
  'kurla-west': 'Mumbai',
  kurla: 'Mumbai',
  'nehru-nagar-kurla-east': 'Mumbai',
  'kamgar-nagar-kurla-east': 'Mumbai',
  'qureshi-nagar-kurla-east': 'Mumbai',
  'tilak-nagar-kurla-east': 'Mumbai',
  'bail-bazar-kurla-west': 'Mumbai',
  'kalina-kurla-west-border': 'Mumbai',
  'kirol-vidyavihar-west': 'Mumbai',
  mumbai: 'Mumbai',
  thane: 'Thane',
  'navi-mumbai': 'Navi Mumbai',
  panvel: 'Navi Mumbai',
  uran: 'Navi Mumbai',
  'kalyan-dombivli': 'Other MMR',
  ulhasnagar: 'Other MMR',
  'bhiwandi-nizampur': 'Other MMR',
  'vasai-virar': 'Other MMR',
  'mira-bhayandar': 'Other MMR',
  ambarnath: 'Other MMR',
  'kulgaon-badlapur': 'Other MMR',
  matheran: 'Other MMR',
  karjat: 'Other MMR',
  khopoli: 'Other MMR',
  pen: 'Other MMR',
  alibag: 'Other MMR',
  palghar: 'Other MMR',
  khalapur: 'Other MMR',
};

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_DOC_MIMES = new Set(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']);

export async function fetchPublishedPropertiesFromDb(
  filters: PropertyFilterState
): Promise<{ ok: boolean; listings: PropertyListing[]; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, listings: [], error: 'Supabase not configured.' };

  const [propsRes, geoRes] = await Promise.all([
    client
      .from('properties')
      .select('*')
      .eq('listing_status', 'published')
      .eq('verification_status', 'verified')
      .eq('is_synthetic_demo', false)
      .order('updated_at', { ascending: false }),
    client.from('geo_nodes').select('id, slug, name, centroid_lat, centroid_lng'),
  ]);

  if (propsRes.error || geoRes.error) {
    return {
      ok: false,
      listings: [],
      error: propsRes.error?.message ?? geoRes.error?.message ?? 'Could not load published listing locations.',
    };
  }

  const geoById = new Map((geoRes.data ?? []).map((g) => [g.id, g]));

  const mapped: PropertyListing[] = (propsRes.data ?? []).map((row) => {
    const geo = geoById.get(row.geo_node_id);
    const slug = geo?.slug ?? '';
    const mmrReference = MMR_URBAN_LOCAL_BODIES.find((place) => place.slug === slug);
    const region = REGION_BY_GEO_SLUG[slug] ?? 'Other MMR';
    const pricePerSqft = row.area_sqft > 0 ? Math.round(row.asking_price_inr / row.area_sqft) : 0;

    return {
      id: row.id,
      title: row.title,
      intent: row.intent,
      category: row.category,
      region,
      localitySlug: slug,
      localityName: geo?.name ?? 'Mumbai Locality',
      postalCode: row.postal_code ?? null,
      projectId: row.project_id ?? undefined,
      askingPriceInr: Number(row.asking_price_inr),
      monthlyRentAskingInr: row.monthly_rent_inr !== null ? Number(row.monthly_rent_inr) : null,
      areaValue: Number(row.area_value),
      areaUnit: row.area_unit,
      areaSqft: Number(row.area_sqft),
      areaBasis: row.area_basis,
      pricePerSqftInr: pricePerSqft,
      bhk: row.bhk,
      furnishing: row.furnishing as PropertyListing['furnishing'],
      possessionStatus: row.possession_status as PropertyListing['possessionStatus'],
      sellerType: row.seller_type,
      sellerDisplayName: row.seller_display_name,
      verificationStatus: row.verification_status,
      listingStatus: row.listing_status,
      approxLocationLabel: row.approx_location_label,
      approximateCoords: {
        lat: row.approx_lat ?? geo?.centroid_lat ?? mmrReference?.coordinates.lat ?? null,
        lng: row.approx_lng ?? geo?.centroid_lng ?? mmrReference?.coordinates.lng ?? null,
      },
      priceType: 'asking',
      isSyntheticDemo: row.is_synthetic_demo,
      sourceLabel: 'Verified Supabase Marketplace Listing',
      updatedAt: row.updated_at.slice(0, 10),
      highlights: row.highlights ?? [],
      risks: row.risks ?? [],
    };
  });

  const q = filters.search.trim().toLowerCase();
  const filtered = mapped.filter((item) => {
    if (filters.intent !== 'all' && item.intent !== filters.intent) return false;
    if (filters.category !== 'all' && item.category !== filters.category) return false;
    if (filters.region !== 'all' && item.region !== filters.region) return false;
    if (filters.localitySlug && item.localitySlug !== filters.localitySlug) return false;
    if (filters.maxBudgetInr !== null && item.askingPriceInr > filters.maxBudgetInr) return false;
    if (filters.verificationOnly && item.verificationStatus !== 'verified') return false;
    if (q) {
      const hay = `${item.title} ${item.localityName} ${item.approxLocationLabel} ${item.postalCode ?? ''} ${item.category}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return { ok: true, listings: filtered };
}

export interface PublicMapProject {
  id: string;
  slug: string;
  name: string;
  category: PropertyCategory;
  verificationStatus: string;
  verificationNote: string;
  localitySlug: string;
  localityName: string;
  lat: number;
  lng: number;
}

export interface PublicMapLocation {
  id: string;
  slug: string;
  name: string;
  level: string;
  lat: number;
  lng: number;
}

/** Adds all geocoded public place nodes to the map without implying boundaries. */
export async function fetchPublicLocationsForMap(): Promise<{
  ok: boolean;
  locations: PublicMapLocation[];
  error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, locations: [], error: 'Supabase is not configured.' };
  const { data, error } = await client
    .from('geo_nodes')
    .select('id, slug, name, level, centroid_lat, centroid_lng');
  if (error) return { ok: false, locations: [], error: error.message };

  const locations = (data ?? []).flatMap((row) => {
    if (row.slug === 'mmr') return [];
    const regionalReference = MMR_URBAN_LOCAL_BODIES.find((place) => place.slug === row.slug);
    const lat = row.centroid_lat ?? regionalReference?.coordinates.lat;
    const lng = row.centroid_lng ?? regionalReference?.coordinates.lng;
    if (lat == null || lng == null) return [];
    return [{ id: row.id, slug: row.slug, name: row.name, level: row.level, lat, lng }];
  });
  return { ok: true, locations };
}

/** Public, approximate project references only. Exact/private owner data is not queried. */
export async function fetchPublicProjectsForMap(): Promise<{
  ok: boolean;
  projects: PublicMapProject[];
  error?: string;
}> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, projects: [], error: 'Supabase is not configured.' };

  const [projectsRes, geoRes] = await Promise.all([
    client.from('projects_buildings').select('*').eq('verification_status', 'verified'),
    client.from('geo_nodes').select('id, slug, name, centroid_lat, centroid_lng'),
  ]);
  if (projectsRes.error || geoRes.error) {
    return {
      ok: false,
      projects: [],
      error: projectsRes.error?.message ?? geoRes.error?.message ?? 'Could not load project locations.',
    };
  }

  const geoById = new Map((geoRes.data ?? []).map((geo) => [geo.id, geo]));
  const projects = (projectsRes.data ?? []).flatMap((row) => {
    const geo = geoById.get(row.geo_node_id);
    const lat = row.approx_lat ?? geo?.centroid_lat;
    const lng = row.approx_lng ?? geo?.centroid_lng;
    if (lat == null || lng == null) return [];
    return [{
      id: row.id,
      slug: row.slug,
      name: row.name,
      category: row.property_category,
      verificationStatus: row.verification_status,
      verificationNote: row.verification_evidence_note,
      localitySlug: geo?.slug ?? '',
      localityName: geo?.name ?? 'MMR',
      lat,
      lng,
    }];
  });
  return { ok: true, projects };
}

export async function fetchSellerOrAdminListingsFromDb(options: {
  userId: string;
  isAdmin: boolean;
}): Promise<{ ok: boolean; listings: PropertyListing[]; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, listings: [], error: 'Supabase not configured.' };

  let query = client.from('properties').select('*').order('updated_at', { ascending: false });
  if (!options.isAdmin) {
    query = query.eq('seller_user_id', options.userId);
  }

  const [propsRes, geoRes] = await Promise.all([
    query,
    client.from('geo_nodes').select('id, slug, name, centroid_lat, centroid_lng'),
  ]);

  if (propsRes.error || geoRes.error) {
    return {
      ok: false,
      listings: [],
      error: propsRes.error?.message ?? geoRes.error?.message ?? 'Could not load listing locations.',
    };
  }

  const geoById = new Map((geoRes.data ?? []).map((g) => [g.id, g]));
  const listings: PropertyListing[] = (propsRes.data ?? []).map((row) => {
    const geo = geoById.get(row.geo_node_id);
    const slug = geo?.slug ?? '';
    const mmrReference = MMR_URBAN_LOCAL_BODIES.find((place) => place.slug === slug);
    const pricePerSqft = row.area_sqft > 0 ? Math.round(row.asking_price_inr / row.area_sqft) : 0;

    return {
      id: row.id,
      title: row.title,
      intent: row.intent,
      category: row.category,
      region: REGION_BY_GEO_SLUG[slug] ?? 'Other MMR',
      localitySlug: slug,
      localityName: geo?.name ?? 'Mumbai',
      postalCode: row.postal_code ?? null,
      askingPriceInr: Number(row.asking_price_inr),
      monthlyRentAskingInr: row.monthly_rent_inr !== null ? Number(row.monthly_rent_inr) : null,
      areaValue: Number(row.area_value),
      areaUnit: row.area_unit,
      areaSqft: Number(row.area_sqft),
      areaBasis: row.area_basis,
      pricePerSqftInr: pricePerSqft,
      bhk: row.bhk,
      furnishing: row.furnishing as PropertyListing['furnishing'],
      possessionStatus: row.possession_status as PropertyListing['possessionStatus'],
      sellerType: row.seller_type,
      sellerDisplayName: row.seller_display_name,
      verificationStatus: row.verification_status,
      listingStatus: row.listing_status,
      approxLocationLabel: row.approx_location_label,
      approximateCoords: {
        lat: row.approx_lat ?? geo?.centroid_lat ?? mmrReference?.coordinates.lat ?? null,
        lng: row.approx_lng ?? geo?.centroid_lng ?? mmrReference?.coordinates.lng ?? null,
      },
      priceType: 'asking',
      isSyntheticDemo: row.is_synthetic_demo,
      sourceLabel: 'Database Listing',
      updatedAt: row.updated_at.slice(0, 10),
      highlights: row.highlights ?? [],
      risks: row.risks ?? [],
    };
  });

  return { ok: true, listings };
}

export async function createDraftListingWithPrivateDetails(input: {
  sellerUserId: string;
  sellerType: SellerType;
  sellerDisplayName: string;
  geoSlug: string;
  title: string;
  intent: ListingIntent;
  category: PropertyCategory;
  askingPriceInr: number;
  monthlyRentInr: number | null;
  areaValue: number;
  areaUnit: AreaUnit;
  areaBasis: AreaBasis;
  approxLocationLabel: string;
  postalCode?: string | null;
  exactAddress: string;
  unitNumber?: string;
  bhk?: number | null;
}): Promise<{ ok: boolean; propertyId?: string; message: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, message: 'Supabase not configured.' };

  const postalCode = input.postalCode?.trim() || null;
  if (postalCode && !/^[1-9][0-9]{5}$/.test(postalCode)) {
    return { ok: false, message: 'PIN code must contain exactly six digits.' };
  }

  const geoRes = await client
    .from('geo_nodes')
    .select('id, centroid_lat, centroid_lng')
    .eq('slug', input.geoSlug)
    .maybeSingle();

  if (geoRes.error || !geoRes.data) {
    return { ok: false, message: geoRes.error?.message ?? `Locality "${input.geoSlug}" not found.` };
  }

  const areaSqft =
    input.areaUnit === 'sqm'
      ? Number((input.areaValue * 10.7639).toFixed(2))
      : input.areaUnit === 'acre'
        ? Number((input.areaValue * 43560).toFixed(2))
        : input.areaValue;

  const propRes = await client
    .from('properties')
    .insert({
      geo_node_id: geoRes.data.id,
      seller_user_id: input.sellerUserId,
      title: input.title.trim(),
      intent: input.intent,
      category: input.category,
      asking_price_inr: input.askingPriceInr,
      monthly_rent_inr: input.monthlyRentInr,
      area_value: input.areaValue,
      area_unit: input.areaUnit,
      area_sqft: areaSqft,
      area_basis: input.areaBasis,
      approx_location_label: input.approxLocationLabel.trim(),
      postal_code: postalCode,
      approx_lat: geoRes.data.centroid_lat,
      approx_lng: geoRes.data.centroid_lng,
      seller_type: input.sellerType,
      seller_display_name: input.sellerDisplayName,
      bhk: input.bhk ?? null,
      listing_status: 'draft',
      verification_status: 'unverified',
      is_synthetic_demo: false,
    })
    .select('id')
    .single();

  if (propRes.error || !propRes.data) {
    return { ok: false, message: propRes.error?.message ?? 'Failed to save listing draft.' };
  }

  const privRes = await client.from('property_private_details').insert({
    property_id: propRes.data.id,
    owner_user_id: input.sellerUserId,
    exact_address: input.exactAddress.trim(),
    unit_number: input.unitNumber?.trim() || null,
  });

  if (privRes.error) {
    return {
      ok: false,
      propertyId: propRes.data.id,
      message: `Draft created, but private address save failed: ${privRes.error.message}`,
    };
  }

  return { ok: true, propertyId: propRes.data.id, message: 'Draft saved securely.' };
}

export async function updateOwnDraftListing(
  propertyId: string,
  updates: {
    title: string;
    askingPriceInr: number;
    monthlyRentInr: number | null;
    approxLocationLabel: string;
  }
): Promise<{ ok: boolean; message: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, message: 'Supabase not configured.' };

  const { error } = await client
    .from('properties')
    .update({
      title: updates.title.trim(),
      asking_price_inr: updates.askingPriceInr,
      monthly_rent_inr: updates.monthlyRentInr,
      approx_location_label: updates.approxLocationLabel.trim(),
    })
    .eq('id', propertyId);

  if (error) return { ok: false, message: error.message };
  return { ok: true, message: 'Draft updated.' };
}

export async function uploadPropertyMediaImage(input: {
  userId: string;
  propertyId: string;
  file: File;
  caption?: string;
}): Promise<{ ok: boolean; message: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, message: 'Supabase not configured.' };

  if (!ALLOWED_IMAGE_MIMES.has(input.file.type)) {
    return { ok: false, message: 'Only JPEG, PNG, or WebP property photos are allowed.' };
  }
  if (input.file.size > 5 * 1024 * 1024) {
    return { ok: false, message: 'Property image exceeds 5 MB limit.' };
  }

  const safeName = input.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${input.userId}/${input.propertyId}/${Date.now()}-${safeName}`;

  const uploadRes = await client.storage
    .from('property-media')
    .upload(storagePath, input.file, { contentType: input.file.type });

  if (uploadRes.error) return { ok: false, message: uploadRes.error.message };

  const metaRes = await client.from('property_images').insert({
    property_id: input.propertyId,
    uploader_id: input.userId,
    storage_path: storagePath,
    caption: input.caption ?? '',
  });

  if (metaRes.error) return { ok: false, message: metaRes.error.message };
  return { ok: true, message: 'Property photo uploaded.' };
}

export async function uploadPrivatePropertyDocument(input: {
  userId: string;
  propertyId: string;
  documentType: 'index_ii' | 'share_certificate' | '7_12_extract' | 'rera_certificate' | 'title_deed' | 'other';
  file: File;
}): Promise<{ ok: boolean; message: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, message: 'Supabase not configured.' };

  if (!ALLOWED_DOC_MIMES.has(input.file.type)) {
    return { ok: false, message: 'Only PDF, JPEG, PNG, or WebP ownership documents are allowed.' };
  }
  if (input.file.size > 10 * 1024 * 1024) {
    return { ok: false, message: 'Document exceeds 10 MB limit.' };
  }

  const safeName = input.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${input.userId}/${input.propertyId}/${Date.now()}-${safeName}`;

  const uploadRes = await client.storage
    .from('property-documents')
    .upload(storagePath, input.file, { contentType: input.file.type });

  if (uploadRes.error) return { ok: false, message: uploadRes.error.message };

  const metaRes = await client.from('property_documents').insert({
    property_id: input.propertyId,
    uploader_id: input.userId,
    document_type: input.documentType,
    storage_path: storagePath,
    file_name: input.file.name,
    mime_type: input.file.type,
    file_size_bytes: input.file.size,
  });

  if (metaRes.error) return { ok: false, message: metaRes.error.message };
  return { ok: true, message: 'Private verification document uploaded securely.' };
}

export async function fetchPropertyImagesAndPrivateDocs(propertyId: string): Promise<{
  images: DbPropertyImage[];
  documents: DbPropertyDocument[];
  privateDetails: DbPrivatePropertyDetails | null;
}> {
  const client = getSupabaseClient();
  if (!client) return { images: [], documents: [], privateDetails: null };

  const [imgRes, docRes, privRes] = await Promise.all([
    client.from('property_images').select('*').eq('property_id', propertyId),
    client.from('property_documents').select('*').eq('property_id', propertyId),
    client.from('property_private_details').select('*').eq('property_id', propertyId).maybeSingle(),
  ]);

  const images: DbPropertyImage[] = (imgRes.data ?? []).map((img) => ({
    id: img.id,
    propertyId: img.property_id,
    storagePath: img.storage_path,
    publicUrl: client.storage.from('property-media').getPublicUrl(img.storage_path).data.publicUrl,
    caption: img.caption,
  }));

  const documents: DbPropertyDocument[] = (docRes.data ?? []).map((doc) => ({
    id: doc.id,
    propertyId: doc.property_id,
    documentType: doc.document_type,
    storagePath: doc.storage_path,
    fileName: doc.file_name,
    mimeType: doc.mime_type,
    fileSizeBytes: doc.file_size_bytes,
    reviewStatus: doc.review_status,
    createdAt: doc.created_at,
  }));

  const privateDetails: DbPrivatePropertyDetails | null = privRes.data
    ? {
        propertyId: privRes.data.property_id,
        exactAddress: privRes.data.exact_address,
        unitNumber: privRes.data.unit_number,
      }
    : null;

  return { images, documents, privateDetails };
}

export async function createPrivateDocSignedUrl(storagePath: string): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client.storage
    .from('property-documents')
    .createSignedUrl(storagePath, 120);
  if (error || !data) return null;
  return data.signedUrl;
}

export async function submitListingForReview(propertyId: string): Promise<{ ok: boolean; message: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, message: 'Supabase not configured.' };
  const { error } = await client.rpc('fn_submit_property_listing', { p_property_id: propertyId });
  if (error) return { ok: false, message: error.message };
  return { ok: true, message: 'Listing submitted for Admin review.' };
}

export async function withdrawOwnListing(propertyId: string): Promise<{ ok: boolean; message: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, message: 'Supabase not configured.' };
  const { error } = await client.rpc('fn_withdraw_property_listing', { p_property_id: propertyId });
  if (error) return { ok: false, message: error.message };
  return { ok: true, message: 'Listing withdrawn.' };
}

export async function adminReviewPropertyListing(
  propertyId: string,
  decision: Extract<ListingStatus, 'under_review' | 'approved' | 'published' | 'rejected' | 'suspended'>,
  note: string
): Promise<{ ok: boolean; message: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, message: 'Supabase not configured.' };
  const { error } = await client.rpc('fn_admin_review_property', {
    p_property_id: propertyId,
    p_decision: decision,
    p_note: note,
  });
  if (error) return { ok: false, message: error.message };
  return { ok: true, message: `Listing updated to ${decision}.` };
}
