import type { UserRole } from './auth';

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          email: string | null;
          phone: string | null;
          preferred_area_unit: 'sqft' | 'sqm' | 'acre';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string;
          email?: string | null;
          phone?: string | null;
          preferred_area_unit?: 'sqft' | 'sqm' | 'acre';
        };
        Update: {
          full_name?: string;
          phone?: string | null;
          preferred_area_unit?: 'sqft' | 'sqm' | 'acre';
          updated_at?: string;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          user_id: string;
          role: UserRole;
          granted_by: string | null;
          granted_at: string;
          revoked_at: string | null;
        };
        Insert: {
          user_id: string;
          role: UserRole;
          granted_by?: string | null;
        };
        Update: {
          revoked_at?: string | null;
        };
        Relationships: [];
      };
      seller_role_requests: {
        Row: {
          id: string;
          user_id: string;
          requested_role: 'owner' | 'builder';
          organization_name: string;
          rera_registration_no: string | null;
          evidence_notes: string;
          status: 'pending' | 'approved' | 'rejected';
          reviewed_by: string | null;
          reviewer_notes: string | null;
          created_at: string;
          reviewed_at: string | null;
        };
        Insert: {
          user_id: string;
          requested_role: 'owner' | 'builder';
          organization_name?: string;
          rera_registration_no?: string | null;
          evidence_notes?: string;
        };
        Update: {
          status?: 'pending' | 'approved' | 'rejected';
          reviewer_notes?: string | null;
        };
        Relationships: [];
      };
      geo_nodes: {
        Row: {
          id: string;
          parent_id: string | null;
          slug: string;
          name: string;
          level: string;
          ward_code: string | null;
          centroid_lat: number | null;
          centroid_lng: number | null;
          is_boundary_verified: boolean;
          overview: string;
          source_attribution: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          parent_id?: string | null;
          slug: string;
          name: string;
          level: string;
          ward_code?: string | null;
          centroid_lat?: number | null;
          centroid_lng?: number | null;
          is_boundary_verified?: boolean;
          overview?: string;
          source_attribution: string;
        };
        Update: {
          name?: string;
          overview?: string;
        };
        Relationships: [];
      };
      geo_roads: {
        Row: {
          id: string;
          geo_node_id: string;
          slug: string;
          name: string;
          road_classification: string;
          approx_lat: number | null;
          approx_lng: number | null;
          source_attribution: string;
          created_at: string;
        };
        Insert: {
          geo_node_id: string;
          slug: string;
          name: string;
          road_classification: string;
          approx_lat?: number | null;
          approx_lng?: number | null;
          source_attribution: string;
        };
        Update: {
          name?: string;
        };
        Relationships: [];
      };
      geo_connectivity_pois: {
        Row: {
          id: string;
          geo_node_id: string;
          name: string;
          poi_category: string;
          approx_lat: number;
          approx_lng: number;
          source_attribution: string;
          created_at: string;
        };
        Insert: {
          geo_node_id: string;
          name: string;
          poi_category: string;
          approx_lat: number;
          approx_lng: number;
          source_attribution: string;
        };
        Update: {
          name?: string;
        };
        Relationships: [];
      };
      projects_buildings: {
        Row: {
          id: string;
          geo_node_id: string;
          road_id: string | null;
          slug: string;
          name: string;
          developer_name: string | null;
          property_category: 'Residential' | 'Commercial' | 'Land';
          rera_registration_no: string | null;
          rera_verification_url: string | null;
          source_url: string | null;
          source_checked_at: string | null;
          submitted_by: string | null;
          verification_status: 'unverified' | 'pending' | 'verified' | 'rejected';
          verification_evidence_note: string;
          approx_lat: number | null;
          approx_lng: number | null;
          specs: Json;
          is_public_landmark: boolean;
          created_at: string;
        };
        Insert: {
          geo_node_id: string;
          slug: string;
          name: string;
          developer_name?: string | null;
          property_category: 'Residential' | 'Commercial' | 'Land';
          rera_registration_no?: string | null;
          rera_verification_url?: string | null;
          source_url?: string | null;
          source_checked_at?: string | null;
          submitted_by?: string | null;
          verification_status?: 'unverified' | 'pending' | 'verified' | 'rejected';
          verification_evidence_note?: string;
          approx_lat?: number | null;
          approx_lng?: number | null;
          specs?: Json;
          is_public_landmark?: boolean;
        };
        Update: {
          name?: string;
          rera_registration_no?: string | null;
        };
        Relationships: [];
      };
      properties: {
        Row: {
          id: string;
          geo_node_id: string;
          project_id: string | null;
          seller_user_id: string | null;
          title: string;
          intent: 'buy' | 'rent';
          category: 'Residential' | 'Commercial' | 'Land';
          asking_price_inr: number;
          monthly_rent_inr: number | null;
          area_value: number;
          area_unit: 'sqft' | 'sqm' | 'acre';
          area_sqft: number;
          area_basis: 'carpet' | 'built_up' | 'super_built_up' | 'plot_area' | 'other';
          approx_location_label: string;
          postal_code: string | null;
          approx_lat: number | null;
          approx_lng: number | null;
          seller_type: 'owner' | 'builder' | 'broker';
          seller_display_name: string;
          bhk: number | null;
          furnishing: string;
          possession_status: string;
          highlights: string[];
          risks: string[];
          verification_status: 'unverified' | 'pending' | 'verified' | 'rejected';
          listing_status:
            | 'draft'
            | 'submitted'
            | 'under_review'
            | 'approved'
            | 'rejected'
            | 'published'
            | 'suspended'
            | 'withdrawn';
          is_synthetic_demo: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          geo_node_id: string;
          project_id?: string | null;
          seller_user_id?: string | null;
          title: string;
          intent: 'buy' | 'rent';
          category: 'Residential' | 'Commercial' | 'Land';
          asking_price_inr: number;
          monthly_rent_inr?: number | null;
          area_value: number;
          area_unit?: 'sqft' | 'sqm' | 'acre';
          area_sqft: number;
          area_basis: 'carpet' | 'built_up' | 'super_built_up' | 'plot_area' | 'other';
          approx_location_label: string;
          postal_code?: string | null;
          approx_lat?: number | null;
          approx_lng?: number | null;
          seller_type: 'owner' | 'builder' | 'broker';
          seller_display_name?: string;
          bhk?: number | null;
          furnishing?: string;
          possession_status?: string;
          highlights?: string[];
          risks?: string[];
          verification_status?: 'unverified' | 'pending' | 'verified' | 'rejected';
          listing_status?:
            | 'draft'
            | 'submitted'
            | 'under_review'
            | 'approved'
            | 'rejected'
            | 'published'
            | 'suspended'
            | 'withdrawn';
          is_synthetic_demo?: boolean;
        };
        Update: {
          title?: string;
          asking_price_inr?: number;
          monthly_rent_inr?: number | null;
          area_value?: number;
          area_sqft?: number;
          approx_location_label?: string;
          bhk?: number | null;
          furnishing?: string;
          possession_status?: string;
          highlights?: string[];
          risks?: string[];
          listing_status?:
            | 'draft'
            | 'submitted'
            | 'under_review'
            | 'approved'
            | 'rejected'
            | 'published'
            | 'suspended'
            | 'withdrawn';
        };
        Relationships: [];
      };
      property_private_details: {
        Row: {
          property_id: string;
          owner_user_id: string;
          exact_address: string;
          unit_number: string | null;
          exact_lat: number | null;
          exact_lng: number | null;
          created_at: string;
        };
        Insert: {
          property_id: string;
          owner_user_id: string;
          exact_address: string;
          unit_number?: string | null;
          exact_lat?: number | null;
          exact_lng?: number | null;
        };
        Update: {
          exact_address?: string;
          unit_number?: string | null;
        };
        Relationships: [];
      };
      property_images: {
        Row: {
          id: string;
          property_id: string;
          uploader_id: string;
          storage_path: string;
          caption: string;
          display_order: number;
          created_at: string;
        };
        Insert: {
          property_id: string;
          uploader_id: string;
          storage_path: string;
          caption?: string;
          display_order?: number;
        };
        Update: {
          caption?: string;
          display_order?: number;
        };
        Relationships: [];
      };
      property_documents: {
        Row: {
          id: string;
          property_id: string;
          uploader_id: string;
          document_type: string;
          storage_path: string;
          file_name: string;
          mime_type: string;
          file_size_bytes: number;
          review_status: 'unverified' | 'pending' | 'verified' | 'rejected';
          created_at: string;
        };
        Insert: {
          property_id: string;
          uploader_id: string;
          document_type: string;
          storage_path: string;
          file_name: string;
          mime_type: string;
          file_size_bytes: number;
        };
        Update: {
          review_status?: 'unverified' | 'pending' | 'verified' | 'rejected';
        };
        Relationships: [];
      };
      price_sources: {
        Row: {
          id: string;
          code: string;
          name: string;
          source_category: string;
          official_url: string | null;
          geographic_coverage: string;
          access_method: string;
          api_availability: string;
          license_restrictions: string;
          update_frequency: string;
          limitations: string;
          is_permitted_for_live_index: boolean;
          created_at: string;
        };
        Insert: {
          code: string;
          name: string;
          source_category: string;
          geographic_coverage: string;
          access_method: string;
          api_availability: string;
          license_restrictions: string;
          update_frequency: string;
          limitations: string;
        };
        Update: {
          name?: string;
        };
        Relationships: [];
      };
      data_import_jobs: {
        Row: {
          id: string;
          source_id: string;
          imported_by: string | null;
          file_name: string;
          total_rows: number;
          accepted_rows: number;
          rejected_rows: number;
          validation_errors: Json;
          status: string;
          created_at: string;
        };
        Insert: {
          source_id: string;
          imported_by?: string | null;
          file_name: string;
          total_rows: number;
          accepted_rows: number;
          rejected_rows: number;
          validation_errors?: Json;
          status?: string;
        };
        Update: {
          status?: string;
        };
        Relationships: [];
      };
      market_observations: {
        Row: {
          id: string;
          geo_node_id: string;
          project_id: string | null;
          source_id: string;
          import_job_id: string | null;
          observation_date: string;
          collection_date: string;
          location_level: string;
          property_category: 'Residential' | 'Commercial' | 'Land';
          price_type: 'transaction' | 'asking' | 'rental' | 'government_reference' | 'synthetic_demo';
          area_basis: 'carpet' | 'built_up' | 'super_built_up' | 'plot_area' | 'other';
          price_per_sqft_inr: number | null;
          monthly_rent_per_sqft_inr: number | null;
          sample_count: number;
          verification_status: 'unverified' | 'pending' | 'verified' | 'rejected';
          confidence_level: 'High' | 'Medium' | 'Low' | 'Insufficient';
          is_synthetic_demo: boolean;
          notes: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          created_at: string;
        };
        Insert: {
          geo_node_id: string;
          project_id?: string | null;
          source_id: string;
          import_job_id?: string | null;
          observation_date: string;
          collection_date?: string;
          location_level: string;
          property_category: 'Residential' | 'Commercial' | 'Land';
          price_type: 'transaction' | 'asking' | 'rental' | 'government_reference' | 'synthetic_demo';
          area_basis: 'carpet' | 'built_up' | 'super_built_up' | 'plot_area' | 'other';
          price_per_sqft_inr?: number | null;
          monthly_rent_per_sqft_inr?: number | null;
          sample_count?: number;
          verification_status?: 'unverified' | 'pending' | 'verified' | 'rejected';
          confidence_level?: 'High' | 'Medium' | 'Low' | 'Insufficient';
          is_synthetic_demo?: boolean;
          notes?: string | null;
        };
        Update: {
          verification_status?: 'unverified' | 'pending' | 'verified' | 'rejected';
          confidence_level?: 'High' | 'Medium' | 'Low' | 'Insufficient';
        };
        Relationships: [];
      };
      housing_price_index_observations: {
        Row: {
          id: string;
          source_id: string;
          geography_label: string;
          geography_scope: 'city';
          fiscal_year: string;
          quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
          period_start: string;
          period_end: string;
          base_year: string;
          index_value: number;
          is_provisional: boolean;
          source_url: string;
          supporting_source_url: string | null;
          source_citation: string;
          notes: string | null;
          verification_status: 'unverified' | 'pending' | 'verified' | 'rejected';
          reviewed_by: string | null;
          reviewed_at: string | null;
          created_at: string;
        };
        Insert: {
          source_id: string;
          geography_label: string;
          geography_scope?: 'city';
          fiscal_year: string;
          quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
          period_start: string;
          period_end: string;
          base_year: string;
          index_value: number;
          is_provisional?: boolean;
          source_url: string;
          supporting_source_url?: string | null;
          source_citation: string;
          notes?: string | null;
          verification_status?: 'unverified' | 'pending' | 'verified' | 'rejected';
        };
        Update: {
          index_value?: number;
          is_provisional?: boolean;
          notes?: string | null;
          verification_status?: 'unverified' | 'pending' | 'verified' | 'rejected';
        };
        Relationships: [];
      };
      enquiries: {
        Row: {
          id: string;
          property_id: string;
          buyer_user_id: string;
          buyer_name: string;
          buyer_contact: string;
          preferred_channel: 'email' | 'phone' | 'either';
          message: string;
          site_visit_requested: boolean;
          preferred_visit_date: string | null;
          status: string;
          created_at: string;
        };
        Insert: {
          property_id: string;
          buyer_user_id: string;
          buyer_name: string;
          buyer_contact: string;
          preferred_channel?: 'email' | 'phone' | 'either';
          message: string;
          site_visit_requested?: boolean;
          preferred_visit_date?: string | null;
        };
        Update: {
          status?: string;
        };
        Relationships: [];
      };
      site_visits: {
        Row: {
          id: string;
          enquiry_id: string | null;
          property_id: string;
          buyer_user_id: string;
          requested_date: string;
          time_slot: string;
          status: string;
          seller_notes: string | null;
          created_at: string;
        };
        Insert: {
          enquiry_id?: string | null;
          property_id: string;
          buyer_user_id: string;
          requested_date: string;
          time_slot?: string;
        };
        Update: {
          status?: string;
          seller_notes?: string | null;
        };
        Relationships: [];
      };
      watchlists: {
        Row: {
          id: string;
          user_id: string;
          item_type: 'property' | 'locality';
          property_id: string | null;
          geo_node_id: string | null;
          created_at: string;
        };
        Insert: {
          user_id: string;
          item_type: 'property' | 'locality';
          property_id?: string | null;
          geo_node_id?: string | null;
        };
        Update: {
          item_type?: 'property' | 'locality';
        };
        Relationships: [];
      };
      saved_comparisons: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          property_ids: string[];
          created_at: string;
        };
        Insert: {
          user_id: string;
          title?: string;
          property_ids: string[];
        };
        Update: {
          title?: string;
          property_ids?: string[];
        };
        Relationships: [];
      };
      audit_logs: {
        Row: {
          id: string;
          actor_user_id: string | null;
          action: string;
          target_table: string;
          target_id: string;
          metadata: Json;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: {
      v_verified_locality_observations: {
        Row: {
          id: string;
          geo_node_id: string;
          geo_slug: string;
          geo_name: string;
          project_id: string | null;
          source_code: string;
          source_name: string;
          observation_date: string;
          collection_date: string;
          location_level: string;
          property_category: 'Residential' | 'Commercial' | 'Land';
          price_type: 'transaction' | 'asking' | 'rental' | 'government_reference' | 'synthetic_demo';
          area_basis: 'carpet' | 'built_up' | 'super_built_up' | 'plot_area' | 'other';
          price_per_sqft_inr: number | null;
          monthly_rent_per_sqft_inr: number | null;
          sample_count: number;
          confidence_level: 'High' | 'Medium' | 'Low' | 'Insufficient';
        };
        Relationships: [];
      };
      v_verified_housing_price_index_observations: {
        Row: {
          id: string;
          geography_label: string;
          geography_scope: 'city';
          fiscal_year: string;
          quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
          period_start: string;
          period_end: string;
          base_year: string;
          index_value: number;
          is_provisional: boolean;
          source_url: string;
          supporting_source_url: string | null;
          source_citation: string;
          notes: string | null;
          source_code: string;
          source_name: string;
        };
        Relationships: [];
      };
    };
    Functions: {
      fn_request_seller_role: {
        Args: {
          p_requested_role: UserRole;
          p_organization_name?: string;
          p_rera_no?: string | null;
          p_evidence_notes?: string;
        };
        Returns: string;
      };
      fn_admin_review_role_request: {
        Args: {
          p_request_id: string;
          p_approve: boolean;
          p_reviewer_notes?: string | null;
        };
        Returns: undefined;
      };
      fn_submit_property_listing: {
        Args: { p_property_id: string };
        Returns: undefined;
      };
      fn_withdraw_property_listing: {
        Args: { p_property_id: string };
        Returns: undefined;
      };
      fn_admin_review_property: {
        Args: {
          p_property_id: string;
          p_decision: string;
          p_note?: string;
        };
        Returns: undefined;
      };
      fn_admin_review_observation: {
        Args: {
          p_observation_id: string;
          p_approve: boolean;
        };
        Returns: undefined;
      };
      fn_admin_review_hpi_observation: {
        Args: {
          p_observation_id: string;
          p_approve: boolean;
        };
        Returns: undefined;
      };
      fn_admin_review_project: {
        Args: {
          p_project_id: string;
          p_approve: boolean;
          p_rera_registration_no?: string | null;
          p_rera_verification_url?: string | null;
          p_evidence_note?: string;
        };
        Returns: undefined;
      };
    };
    Enums: {
      app_role: UserRole;
    };
    CompositeTypes: Record<string, never>;
  };
}
