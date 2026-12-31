import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, FileText, Lock, MapPin, Send, ShieldCheck } from 'lucide-react';
import { formatArea, formatAreaBasis, formatInr } from '@/lib/formatters';
import { getSupabaseClient } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { getPropertyById, submitEnquiryAttempt } from '@/services/listingService';
import {
  createPrivateDocSignedUrl,
  fetchPropertyImagesAndPrivateDocs,
  fetchPublishedPropertiesFromDb,
  type DbPrivatePropertyDetails,
  type DbPropertyDocument,
  type DbPropertyImage,
} from '@/services/marketplaceDbService';
import { submitEnquiryAndOptionalVisitInDb } from '@/services/workspaceDbService';
import { DEFAULT_PROPERTY_FILTERS, type PropertyListing } from '@/types/property';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Modal,
  SectionHeader,
  Select,
} from '@/components/common';
import { DemoNoticeBanner } from '@/components/investment/DemoNoticeBanner';

export function PropertyDetailsPage() {
  const { id } = useParams();
  const { isConfigured, authUser, profile } = useAuth();
  const { pushToast } = useToast();

  const demoMatch = getPropertyById(id).data;
  const [dbProperty, setDbProperty] = useState<PropertyListing | null>(null);
  const [images, setImages] = useState<DbPropertyImage[]>([]);
  const [privateDocs, setPrivateDocs] = useState<DbPropertyDocument[]>([]);
  const [privateDetails, setPrivateDetails] = useState<DbPrivatePropertyDetails | null>(null);

  const [enquiryModalOpen, setEnquiryModalOpen] = useState(false);
  const [buyerName, setBuyerName] = useState(profile?.fullName ?? '');
  const [buyerContact, setBuyerContact] = useState(authUser?.email ?? '');
  const [preferredChannel, setPreferredChannel] = useState<'email' | 'phone' | 'either'>('email');
  const [message, setMessage] = useState('');
  const [siteVisitRequested, setSiteVisitRequested] = useState(false);
  const [preferredVisitDate, setPreferredVisitDate] = useState('');
  const [submittingEnquiry, setSubmittingEnquiry] = useState(false);

  useEffect(() => {
    setBuyerName(profile?.fullName ?? '');
    setBuyerContact(authUser?.email ?? '');
  }, [authUser?.email, profile?.fullName]);

  useEffect(() => {
    if (!isConfigured || !id || id.startsWith('demo-')) return;
    let mounted = true;
    const client = getSupabaseClient();
    if (!client) return;

    void fetchPublishedPropertiesFromDb(DEFAULT_PROPERTY_FILTERS).then((res) => {
      if (!mounted) return;
      const found = res.listings.find((l) => l.id === id) ?? null;
      setDbProperty(found);
    });

    void fetchPropertyImagesAndPrivateDocs(id).then((assets) => {
      if (!mounted) return;
      setImages(assets.images);
      setPrivateDocs(assets.documents);
      setPrivateDetails(assets.privateDetails);
    });

    return () => {
      mounted = false;
    };
  }, [id, isConfigured]);

  const property = dbProperty ?? demoMatch;

  if (!property) {
    return (
      <div className="space-y-4">
        <SectionHeader title="Property Details" />
        <EmptyState
          title="Property record not found"
          description={`No listing matched ID "${id}".`}
          action={
            <Link to="/marketplace">
              <Button variant="primary">Back to Marketplace</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const handleOpenSignedDoc = async (path: string) => {
    const url = await createPrivateDocSignedUrl(path);
    if (!url) {
      pushToast({
        title: 'Access denied or unavailable',
        description: 'Only the listing owner or Admin can open private documents.',
        variant: 'error',
      });
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isConfigured || property.isSyntheticDemo) {
      const res = submitEnquiryAttempt(property.id);
      pushToast({
        title: res.ok ? 'Enquiry submitted' : 'Live DB listing & Auth required',
        description: property.isSyntheticDemo
          ? 'Enquiries cannot be sent to synthetic DEMO DATA listings.'
          : res.message,
        variant: 'warning',
      });
      setEnquiryModalOpen(false);
      return;
    }

    if (!authUser) {
      pushToast({
        title: 'Sign in required',
        description: 'Sign in first so your enquiry is associated with your authenticated account.',
        variant: 'warning',
      });
      return;
    }

    if (!buyerName.trim() || !buyerContact.trim() || !message.trim()) {
      pushToast({
        title: 'Complete all required fields',
        variant: 'error',
      });
      return;
    }

    setSubmittingEnquiry(true);
    const res = await submitEnquiryAndOptionalVisitInDb({
      propertyId: property.id,
      buyerUserId: authUser.id,
      buyerName,
      buyerContact,
      preferredChannel,
      message,
      siteVisitRequested,
      preferredVisitDate,
    });
    setSubmittingEnquiry(false);

    pushToast({
      title: res.ok ? 'Enquiry saved' : 'Submission failed',
      description: res.message,
      variant: res.ok ? 'success' : 'error',
    });

    if (res.ok) {
      setMessage('');
      setEnquiryModalOpen(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title={property.title}
        subtitle={`${property.approxLocationLabel} • ${property.region} • Updated ${property.updatedAt}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to={`/localities/${property.localitySlug}`}>
              <Button variant="outline" size="sm">
                Locality Profile
              </Button>
            </Link>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setEnquiryModalOpen(true)}
              leftIcon={<Send className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Enquire / Request Visit
            </Button>
          </div>
        }
      />

      {property.isSyntheticDemo ? <DemoNoticeBanner /> : null}

      {images.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {images.map((img) => (
            <div key={img.id} className="rounded-lg border border-border overflow-hidden bg-panel">
              <img
                src={img.publicUrl}
                alt={img.caption || property.title}
                className="w-full h-44 object-cover"
              />
            </div>
          ))}
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Asset Specifications &amp; Valuation Context</CardTitle>
              <CardDescription>{property.sourceLabel}</CardDescription>
            </div>
            <div className="flex items-center gap-1.5">
              {property.isSyntheticDemo ? <Badge variant="demo">DEMO DATA</Badge> : <Badge variant="info">LIVE DB</Badge>}
              <Badge variant={property.verificationStatus === 'verified' ? 'positive' : 'warning'}>
                {property.verificationStatus}
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-lg border border-border bg-canvas/70 p-3">
                <p className="text-[11px] text-text-muted">Asking Price</p>
                <p className="mt-1 text-base font-semibold tabular-nums-strict">
                  {formatInr(property.askingPriceInr, true)}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-canvas/70 p-3">
                <p className="text-[11px] text-text-muted">Rate / sq ft</p>
                <p className="mt-1 text-base font-semibold tabular-nums-strict">
                  {formatInr(property.pricePerSqftInr)}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-canvas/70 p-3">
                <p className="text-[11px] text-text-muted">Area</p>
                <p className="mt-1 text-sm font-semibold tabular-nums-strict">
                  {formatArea(property.areaValue, property.areaUnit)}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-canvas/70 p-3">
                <p className="text-[11px] text-text-muted">Area Basis</p>
                <p className="mt-1 text-sm font-semibold">
                  {formatAreaBasis(property.areaBasis)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-2">
                  Key Attributes
                </h3>
                <ul className="space-y-1.5 text-xs text-text-secondary">
                  {(property.highlights.length > 0 ? property.highlights : ['Carpet / plot basis documented']).map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <ShieldCheck className="h-4 w-4 text-positive shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-2">
                  Disclosed Risks &amp; Caveats
                </h3>
                <ul className="space-y-1.5 text-xs text-text-secondary">
                  {(property.risks.length > 0 ? property.risks : ['Verify registered title & society NOC independently']).map((risk) => (
                    <li key={risk} className="flex items-start gap-2">
                      <AlertTriangle className="h-4 w-4 text-warning shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{risk}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Privacy &amp; Seller Boundary</CardTitle>
            <Lock className="h-4 w-4 text-info" aria-hidden="true" />
          </CardHeader>
          <CardContent className="space-y-3 text-xs text-text-secondary">
            <div className="flex items-start gap-2 rounded-lg border border-border bg-canvas/70 p-3">
              <MapPin className="h-4 w-4 text-positive shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-medium text-text-primary">Approximate Public Location</p>
                <p className="mt-0.5">
                  {property.approximateCoords.lat != null && property.approximateCoords.lng != null
                    ? `Coords (${property.approximateCoords.lat.toFixed(3)}, ${property.approximateCoords.lng.toFixed(3)}). `
                    : 'Public coordinates are not recorded. '}
                  Exact unit number and ownership documents remain isolated in <code>property_private_details</code>.
                </p>
              </div>
            </div>

            {privateDetails ? (
              <div className="rounded-lg border border-positive/40 bg-positive/10 p-3 space-y-1">
                <p className="font-semibold text-positive">Authorized Private Details (Owner/Admin Only)</p>
                <p className="text-text-primary">{privateDetails.exactAddress}</p>
                {privateDetails.unitNumber ? <p>Unit: {privateDetails.unitNumber}</p> : null}
              </div>
            ) : null}

            {privateDocs.length > 0 ? (
              <div className="space-y-1.5">
                <p className="font-semibold text-text-primary">Private Verification Documents</p>
                {privateDocs.map((doc) => (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => handleOpenSignedDoc(doc.storagePath)}
                    className="w-full flex items-center justify-between rounded border border-border px-2.5 py-1.5 text-left hover:bg-panel-elevated"
                  >
                    <span className="inline-flex items-center gap-1.5 truncate">
                      <FileText className="h-3.5 w-3.5 text-info" aria-hidden="true" />
                      <span className="truncate">{doc.fileName}</span>
                    </span>
                    <Badge variant="neutral">{doc.reviewStatus}</Badge>
                  </button>
                ))}
              </div>
            ) : null}

            <p>
              Seller: <strong className="text-text-primary">{property.sellerDisplayName}</strong>
            </p>
            <p>
              Status: <strong className="text-text-primary capitalize">{property.listingStatus}</strong>
            </p>
          </CardContent>
        </Card>
      </div>

      <Modal
        open={enquiryModalOpen}
        onClose={() => setEnquiryModalOpen(false)}
        title="Enquiry & Site Visit Request"
        description={
          property.isSyntheticDemo
            ? 'Demo listing — live enquiry writes require a published database property.'
            : 'Enquiries are stored privately and visible only to you and the listing owner.'
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setEnquiryModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              form="property-enquiry-form"
              loading={submittingEnquiry}
            >
              Submit Enquiry
            </Button>
          </>
        }
      >
        <form id="property-enquiry-form" onSubmit={handleEnquirySubmit} className="space-y-3">
          <Input
            label="Your Name"
            value={buyerName}
            onChange={(e) => setBuyerName(e.target.value)}
            required
          />
          <Input
            label="Contact (Email or Phone)"
            value={buyerContact}
            onChange={(e) => setBuyerContact(e.target.value)}
            required
          />
          <Select
            label="Preferred Contact Channel"
            value={preferredChannel}
            onChange={(e) => setPreferredChannel(e.target.value as 'email' | 'phone' | 'either')}
            options={[
              { value: 'email', label: 'Email' },
              { value: 'phone', label: 'Phone' },
              { value: 'either', label: 'Either Email or Phone' },
            ]}
          />
          <Input
            label="Message to Seller"
            placeholder="Interested in carpet area verification and site visit availability…"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
          />
          <label className="flex items-center gap-2 text-xs text-text-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={siteVisitRequested}
              onChange={(e) => setSiteVisitRequested(e.target.checked)}
              className="h-4 w-4 accent-positive"
            />
            <span>Request an on-site property visit</span>
          </label>
          {siteVisitRequested ? (
            <Input
              label="Preferred Visit Date"
              type="date"
              value={preferredVisitDate}
              onChange={(e) => setPreferredVisitDate(e.target.value)}
            />
          ) : null}
        </form>
      </Modal>
    </div>
  );
}
