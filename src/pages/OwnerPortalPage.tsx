import { useCallback, useEffect, useState, type ChangeEvent } from 'react';
import { FileLock2, KeyRound, Plus, Send, Trash2, Upload } from 'lucide-react';
import { formatInr } from '@/lib/formatters';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { KURLA_GEO_HIERARCHY } from '@/services/kurlaData';
import { MMR_URBAN_LOCAL_BODIES } from '@/services/mmrCoverage';
import {
  createDraftListingWithPrivateDetails,
  fetchSellerOrAdminListingsFromDb,
  submitListingForReview,
  updateOwnDraftListing,
  uploadPrivatePropertyDocument,
  uploadPropertyMediaImage,
  withdrawOwnListing,
} from '@/services/marketplaceDbService';
import type { AreaBasis, AreaUnit, PropertyCategory } from '@/types/market';
import type { ListingIntent, PropertyListing } from '@/types/property';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  SectionHeader,
  Select,
} from '@/components/common';
import { RoleBoundaryBanner } from '@/components/investment/RoleBoundaryBanner';

export function OwnerPortalPage() {
  const { isConfigured, authUser, profile, hasRole, ownerRequestStatus, requestSellerRole } =
    useAuth();
  const { pushToast } = useToast();

  const isVerifiedSeller = hasRole('owner') || hasRole('builder') || hasRole('admin');
  const [myListings, setMyListings] = useState<PropertyListing[]>([]);
  const [loadingListings, setLoadingListings] = useState(false);

  // Role request state
  const [orgName, setOrgName] = useState('');
  const [evidenceNotes, setEvidenceNotes] = useState('');
  const [requestingRole, setRequestingRole] = useState(false);

  // New draft listing state
  const [title, setTitle] = useState('');
  const [geoSlug, setGeoSlug] = useState('kurla-east');
  const [intent, setIntent] = useState<ListingIntent>('buy');
  const [category, setCategory] = useState<PropertyCategory>('Residential');
  const [askingPrice, setAskingPrice] = useState('12500000');
  const [monthlyRent, setMonthlyRent] = useState('');
  const [areaValue, setAreaValue] = useState('720');
  const [areaUnit, setAreaUnit] = useState<AreaUnit>('sqft');
  const [areaBasis, setAreaBasis] = useState<AreaBasis>('carpet');
  const [approxLabel, setApproxLabel] = useState('Nehru Nagar Vicinity, Kurla East');
  const [postalCode, setPostalCode] = useState('');
  const [exactAddress, setExactAddress] = useState('');
  const [unitNumber, setUnitNumber] = useState('');
  const [savingDraft, setSavingDraft] = useState(false);

  // Draft edit modal/inline state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPrice, setEditPrice] = useState('');

  const kurlaNodes = KURLA_GEO_HIERARCHY.filter(
    (n) => n.level === 'sub_locality' || n.level === 'neighbourhood'
  );
  const listingGeoOptions = [
    ...MMR_URBAN_LOCAL_BODIES.map((place) => ({ value: place.slug, label: place.name })),
    ...kurlaNodes.map((node) => ({ value: node.slug, label: `${node.name} · Kurla` })),
  ];

  const loadMyListings = useCallback(async () => {
    if (!isConfigured || !authUser || !isVerifiedSeller) return;
    setLoadingListings(true);
    const res = await fetchSellerOrAdminListingsFromDb({ userId: authUser.id, isAdmin: false });
    setLoadingListings(false);
    if (res.ok) setMyListings(res.listings);
  }, [authUser, isConfigured, isVerifiedSeller]);

  useEffect(() => {
    void loadMyListings();
  }, [loadMyListings]);

  const handleRequestOwnerRole = async (e: React.FormEvent) => {
    e.preventDefault();
    setRequestingRole(true);
    const res = await requestSellerRole({
      requestedRole: 'owner',
      organizationName: orgName,
      evidenceNotes,
    });
    setRequestingRole(false);
    pushToast({
      title: res.ok ? 'Verification request submitted' : 'Request failed',
      description: res.message,
      variant: res.ok ? 'success' : 'error',
    });
  };

  const handleCreateDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isConfigured || !authUser) {
      pushToast({
        title: 'Live Supabase Auth required',
        description: 'Sign in with the connected Supabase account and an approved owner or builder role.',
        variant: 'warning',
      });
      return;
    }

    setSavingDraft(true);
    const res = await createDraftListingWithPrivateDetails({
      sellerUserId: authUser.id,
      sellerType: hasRole('builder') && !hasRole('owner') ? 'builder' : 'owner',
      sellerDisplayName: profile?.fullName || (hasRole('builder') ? 'Verified Builder' : 'Verified Owner'),
      geoSlug,
      title,
      intent,
      category,
      askingPriceInr: Number(askingPrice) || 0,
      monthlyRentInr: monthlyRent ? Number(monthlyRent) : null,
      areaValue: Number(areaValue) || 1,
      areaUnit,
      areaBasis,
      approxLocationLabel: approxLabel,
      postalCode,
      exactAddress,
      unitNumber,
    });
    setSavingDraft(false);

    pushToast({
      title: res.ok ? 'Draft saved' : 'Could not save draft',
      description: res.message,
      variant: res.ok ? 'success' : 'error',
    });

    if (res.ok) {
      setTitle('');
      setPostalCode('');
      setExactAddress('');
      setUnitNumber('');
      await loadMyListings();
    }
  };

  const handleUploadImage = async (propertyId: string, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !authUser) return;
    const res = await uploadPropertyMediaImage({ userId: authUser.id, propertyId, file });
    pushToast({
      title: res.ok ? 'Photo uploaded' : 'Upload failed',
      description: res.message,
      variant: res.ok ? 'success' : 'error',
    });
  };

  const handleUploadPrivateDoc = async (propertyId: string, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !authUser) return;
    const res = await uploadPrivatePropertyDocument({
      userId: authUser.id,
      propertyId,
      documentType: 'index_ii',
      file,
    });
    pushToast({
      title: res.ok ? 'Private document uploaded' : 'Upload failed',
      description: res.message,
      variant: res.ok ? 'success' : 'error',
    });
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Owner Portal / Seller Inventory"
        subtitle="Owners and verified builders can submit listing drafts, attach private evidence, and track admin review."
      />

      <RoleBoundaryBanner
        requiredRole="Owner or Builder (Admin-Approved)"
        currentRole={isVerifiedSeller ? (hasRole('builder') ? 'builder' : 'owner') : 'buyer_investor'}
        explanation="New accounts start as buyer_investor. Owners and builders must be verified before submitting listings; admins approve them before public visibility."
      />

      {/* Owner Role Verification Request (shown when user lacks owner permission) */}
      {!isVerifiedSeller ? (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Request Property Owner Verification</CardTitle>
              <CardDescription>
                Current status: <Badge variant="warning">{ownerRequestStatus}</Badge>
              </CardDescription>
            </div>
            <KeyRound className="h-4 w-4 text-positive" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <form onSubmit={handleRequestOwnerRole} className="space-y-3 max-w-xl">
              <Input
                label="Society / Locality Name"
                placeholder="e.g., Nehru Nagar Co-op Housing Society, Kurla East"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                required
              />
              <Input
                label="Ownership Evidence Reference (Index II / Share Certificate Note)"
                placeholder="Reference summary for Admin review (do not paste sensitive ID numbers)"
                value={evidenceNotes}
                onChange={(e) => setEvidenceNotes(e.target.value)}
                required
              />
              <Button
                type="submit"
                variant="primary"
                loading={requestingRole}
                disabled={!isConfigured || !authUser || ownerRequestStatus === 'pending'}
              >
                {ownerRequestStatus === 'pending'
                  ? 'Verification Pending Admin Review'
                  : 'Submit Owner Verification Request'}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Create Property Listing Draft</CardTitle>
              <CardDescription>
                Public approximate label stays visible; exact address writes to isolated <code>property_private_details</code>.
              </CardDescription>
            </div>
            <Plus className="h-4 w-4 text-positive" aria-hidden="true" />
          </CardHeader>

          <CardContent>
            <form onSubmit={handleCreateDraft} className="space-y-3">
              <Input
                label="Listing Title"
                placeholder="e.g., 2 BHK Flat — Nehru Nagar, Kurla East"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Select
                  label="Locality / Neighbourhood"
                  value={geoSlug}
                  onChange={(e) => {
                    const nextSlug = e.target.value;
                    setGeoSlug(nextSlug);
                    const selectedPlace = listingGeoOptions.find((place) => place.value === nextSlug);
                    if (selectedPlace) setApproxLabel(selectedPlace.label);
                  }}
                  options={listingGeoOptions}
                />
                <Select
                  label="Intent"
                  value={intent}
                  onChange={(e) => setIntent(e.target.value as ListingIntent)}
                  options={[
                    { value: 'buy', label: 'For Sale' },
                    { value: 'rent', label: 'For Rent' },
                  ]}
                />
                <Select
                  label="Category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PropertyCategory)}
                  options={[
                    { value: 'Residential', label: 'Residential' },
                    { value: 'Commercial', label: 'Commercial' },
                    { value: 'Land', label: 'Land' },
                  ]}
                />
                <Select
                  label="Area Basis"
                  value={areaBasis}
                  onChange={(e) => setAreaBasis(e.target.value as AreaBasis)}
                  options={[
                    { value: 'carpet', label: 'Carpet Area' },
                    { value: 'built_up', label: 'Built-up Area' },
                    { value: 'super_built_up', label: 'Super Built-up' },
                    { value: 'plot_area', label: 'Plot Area' },
                  ]}
                />
                <Input
                  label="Asking Price (INR)"
                  type="number"
                  min={1}
                  value={askingPrice}
                  onChange={(e) => setAskingPrice(e.target.value)}
                  required
                />
                <Input
                  label="Monthly Rent (Optional, INR)"
                  type="number"
                  min={0}
                  value={monthlyRent}
                  onChange={(e) => setMonthlyRent(e.target.value)}
                />
                <Input
                  label="Area Value"
                  type="number"
                  min={1}
                  value={areaValue}
                  onChange={(e) => setAreaValue(e.target.value)}
                  required
                />
                <Select
                  label="Area Unit"
                  value={areaUnit}
                  onChange={(e) => setAreaUnit(e.target.value as AreaUnit)}
                  options={[
                    { value: 'sqft', label: 'sq ft' },
                    { value: 'sqm', label: 'sq m' },
                    { value: 'acre', label: 'acres' },
                  ]}
                />
              </div>

              <Input
                label="Approximate Public Location Label"
                value={approxLabel}
                onChange={(e) => setApproxLabel(e.target.value)}
                required
              />
              <Input
                label="PIN Code (optional, 6 digits)"
                inputMode="numeric"
                autoComplete="postal-code"
                maxLength={6}
                placeholder="e.g., 400024"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
              />
              <p className="-mt-2 text-[11px] text-text-muted">
                Used for postal search. One PIN can cover several distinct price micro-markets.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  label="Exact Street Address (Private)"
                  placeholder="Protected by RLS — Owner & Admin only"
                  value={exactAddress}
                  onChange={(e) => setExactAddress(e.target.value)}
                  required
                />
                <Input
                  label="Flat / Plot Number (Private)"
                  placeholder="e.g., B-402"
                  value={unitNumber}
                  onChange={(e) => setUnitNumber(e.target.value)}
                />
              </div>

              <Button
                type="submit"
                variant="primary"
                loading={savingDraft}
                disabled={!isConfigured || !isVerifiedSeller}
              >
                Save Listing Draft
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>My Listings &amp; Verification Documents</CardTitle>
              <CardDescription>
                Upload property photos and private owner or developer evidence, edit drafts, or submit listings for review.
              </CardDescription>
            </div>
            <FileLock2 className="h-4 w-4 text-info" aria-hidden="true" />
          </CardHeader>

          <CardContent className="space-y-3">
            {loadingListings ? (
              <p className="text-xs text-text-secondary">Loading your database listings…</p>
            ) : myListings.length === 0 ? (
              <p className="text-xs text-text-muted">
                No listings created under this account yet. Drafts appear here with image &amp; private document upload controls.
              </p>
            ) : (
              myListings.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-border bg-canvas/70 p-3.5 space-y-2.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-text-primary">{item.title}</p>
                      <p className="text-[11px] text-text-muted">
                        {item.localityName} • {formatInr(item.askingPriceInr, true)}
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      <Badge variant="info">{item.listingStatus}</Badge>
                      <Badge variant={item.verificationStatus === 'verified' ? 'positive' : 'warning'}>
                        {item.verificationStatus}
                      </Badge>
                    </div>
                  </div>

                  {editingId === item.id ? (
                    <div className="space-y-2 border-t border-border pt-2">
                      <Input label="Edit Title" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
                      <Input
                        label="Edit Asking Price"
                        type="number"
                        value={editPrice}
                        onChange={(e) => setEditPrice(e.target.value)}
                      />
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={async () => {
                            const r = await updateOwnDraftListing(item.id, {
                              title: editTitle,
                              askingPriceInr: Number(editPrice) || item.askingPriceInr,
                              monthlyRentInr: item.monthlyRentAskingInr,
                              approxLocationLabel: item.approxLocationLabel,
                            });
                            pushToast({ title: r.message, variant: r.ok ? 'success' : 'error' });
                            setEditingId(null);
                            await loadMyListings();
                          }}
                        >
                          Save Changes
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap gap-2 pt-1">
                    {item.listingStatus === 'draft' ? (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditingId(item.id);
                            setEditTitle(item.title);
                            setEditPrice(String(item.askingPriceInr));
                          }}
                        >
                          Edit Draft
                        </Button>
                        <Button
                          size="sm"
                          variant="primary"
                          leftIcon={<Send className="h-3 w-3" aria-hidden="true" />}
                          onClick={async () => {
                            const r = await submitListingForReview(item.id);
                            pushToast({ title: r.message, variant: r.ok ? 'success' : 'error' });
                            await loadMyListings();
                          }}
                        >
                          Submit for Review
                        </Button>
                      </>
                    ) : null}

                    {item.listingStatus !== 'withdrawn' ? (
                      <Button
                        size="sm"
                        variant="danger"
                        leftIcon={<Trash2 className="h-3 w-3" aria-hidden="true" />}
                        onClick={async () => {
                          const r = await withdrawOwnListing(item.id);
                          pushToast({ title: r.message, variant: r.ok ? 'info' : 'error' });
                          await loadMyListings();
                        }}
                      >
                        Withdraw
                      </Button>
                    ) : null}

                    <label className="inline-flex items-center gap-1 rounded border border-border-strong px-2.5 py-1 text-[11px] cursor-pointer hover:bg-panel-elevated">
                      <Upload className="h-3 w-3" aria-hidden="true" />
                      <span>Photo</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => handleUploadImage(item.id, e)}
                        className="sr-only"
                      />
                    </label>

                    <label className="inline-flex items-center gap-1 rounded border border-info/40 px-2.5 py-1 text-[11px] text-info cursor-pointer hover:bg-info/10">
                      <FileLock2 className="h-3 w-3" aria-hidden="true" />
                      <span>Private Doc (PDF/Img)</span>
                      <input
                        type="file"
                        accept="application/pdf,image/jpeg,image/png,image/webp"
                        onChange={(e) => handleUploadPrivateDoc(item.id, e)}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
