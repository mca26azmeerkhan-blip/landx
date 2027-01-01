import { getBackendAvailability } from '@/lib/supabase';

export interface BackendMutationResult {
  ok: boolean;
  message: string;
}

/** Compatibility response for callers that cannot reach the authenticated DB path. */
export function submitEnquiryAttempt(_propertyId: string): BackendMutationResult {
  const backend = getBackendAvailability();
  if (!backend.canPersistWrites) {
    return {
      ok: false,
      message: 'A live Supabase connection and authenticated account are required to submit an enquiry.',
    };
  }
  return {
    ok: false,
    message: 'Submit enquiries through the authenticated published-listing workflow.',
  };
}
