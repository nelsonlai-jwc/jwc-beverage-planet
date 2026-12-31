export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      exams: {
        Row: {
          closed_at: string | null
          closes_at: string | null
          created_at: string
          created_by: string
          id: string
          max_attempts: number
          menu_id: string
          multi_percent: number
          open_days: number
          outlet_id: string
          pass_percent: number
          published_at: string | null
          question_count: number
          question_types: string[]
          recipe_ids: string[]
          revision: number
          status: string
          time_limit_minutes: number
          title: string
          updated_at: string
        }
        Insert: {
          closed_at?: string | null
          created_by?: string
          id?: string
          max_attempts?: number
          menu_id: string
          multi_percent?: number
          open_days: number
          outlet_id: string
          pass_percent?: number
          question_count: number
          question_types: string[]
          recipe_ids: string[]
          time_limit_minutes: number
          title: string
        }
        Update: {
          closed_at?: string | null
          max_attempts?: number
          open_days?: number
          pass_percent?: number
          question_count?: number
          question_types?: string[]
          time_limit_minutes?: number
          title?: string
        }
        Relationships: []
      }
      exam_invitees: {
        Row: { exam_id: string; extra_attempts: number; user_id: string }
        Insert: { exam_id: string; extra_attempts?: number; user_id: string }
        Update: { extra_attempts?: number }
        Relationships: []
      }
      exam_questions: {
        Row: {
          correct: string[]
          created_at: string
          edit_prompt: string | null
          exam_id: string
          id: string
          image_path: string | null
          kind: string
          needs_photo_edit: boolean
          options: Json
          points: number
          position: number
          qtype: string
          recipe_id: string | null
          revision: number
          source: string | null
          source_photo_id: string | null
          stem: Json
          updated_at: string
        }
        Insert: {
          correct: string[]
          edit_prompt?: string | null
          exam_id: string
          id?: string
          image_path?: string | null
          kind: string
          needs_photo_edit?: boolean
          options: Json
          points?: number
          position: number
          qtype: string
          recipe_id?: string | null
          source?: string | null
          source_photo_id?: string | null
          stem: Json
        }
        Update: {
          correct?: string[]
          edit_prompt?: string | null
          image_path?: string | null
          kind?: string
          needs_photo_edit?: boolean
          options?: Json
          points?: number
          position?: number
          qtype?: string
          recipe_id?: string | null
          source?: string | null
          source_photo_id?: string | null
          stem?: Json
        }
        Relationships: []
      }
      exam_attempts: {
        Row: {
          attempt_no: number
          auto_submitted: boolean
          deadline_at: string
          exam_id: string
          id: string
          max_score: number | null
          score: number | null
          started_at: string
          submitted_at: string | null
          tab_switches: number
          user_id: string
        }
        Insert: Record<string, never>
        Update: Record<string, never>
        Relationships: []
      }
      app_settings: {
        Row: {
          currency: string
          id: boolean
          revision: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          currency?: string
          id?: boolean
          revision?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          currency?: string
          id?: boolean
          revision?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "app_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_events: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          entity_id: string
          entity_type: string
          id: number
          idempotency_key: string | null
          outlet_id: string | null
          reason: string | null
        }
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          entity_id: string
          entity_type: string
          id?: never
          idempotency_key?: string | null
          outlet_id?: string | null
          reason?: string | null
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: never
          idempotency_key?: string | null
          outlet_id?: string | null
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "approval_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_events_outlet_id_fkey"
            columns: ["outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_events: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: number
          new_values: Json | null
          old_values: Json | null
          record_id: string | null
          table_name: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: never
          new_values?: Json | null
          old_values?: Json | null
          record_id?: string | null
          table_name: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: never
          new_values?: Json | null
          old_values?: Json | null
          record_id?: string | null
          table_name?: string
        }
        Relationships: []
      }
      brewers: {
        Row: {
          all_outlets: boolean
          brand: string | null
          brewer_type: string
          created_at: string
          id: string
          is_active: boolean
          model: string | null
          name: string
          notes: string | null
          revision: number
          serial_number: string | null
          updated_at: string
        }
        Insert: {
          all_outlets?: boolean
          brand?: string | null
          brewer_type?: string
          created_at?: string
          id?: string
          is_active?: boolean
          model?: string | null
          name: string
          notes?: string | null
          revision?: number
          serial_number?: string | null
          updated_at?: string
        }
        Update: {
          all_outlets?: boolean
          brand?: string | null
          brewer_type?: string
          created_at?: string
          id?: string
          is_active?: boolean
          model?: string | null
          name?: string
          notes?: string | null
          revision?: number
          serial_number?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      calibration_drinks: {
        Row: {
          business_date: string
          calibration_id: string
          coffee_bean_material_id: string
          drink_type: string
          grinder_id: string | null
          id: string
          outlet_id: string | null
          purpose: string
          record_deleted: boolean
          superseded_at: string | null
          superseded_by: string | null
        }
        Insert: {
          business_date: string
          calibration_id: string
          coffee_bean_material_id: string
          drink_type: string
          grinder_id?: string | null
          id?: string
          outlet_id?: string | null
          purpose: string
          record_deleted?: boolean
          superseded_at?: string | null
          superseded_by?: string | null
        }
        Update: {
          business_date?: string
          calibration_id?: string
          coffee_bean_material_id?: string
          drink_type?: string
          grinder_id?: string | null
          id?: string
          outlet_id?: string | null
          purpose?: string
          record_deleted?: boolean
          superseded_at?: string | null
          superseded_by?: string | null
        }
        Relationships: []
      }
      calibration_history: {
        Row: {
          calibration_id: string
          changed_at: string
          changed_by: string | null
          id: number
          previous: Json
        }
        Insert: {
          calibration_id: string
          changed_at?: string
          changed_by?: string | null
          id?: never
          previous: Json
        }
        Update: {
          calibration_id?: string
          changed_at?: string
          changed_by?: string | null
          id?: never
          previous?: Json
        }
        Relationships: [
          {
            foreignKeyName: "calibration_history_calibration_id_fkey"
            columns: ["calibration_id"]
            isOneToOne: false
            referencedRelation: "calibrations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calibration_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      calibration_shots: {
        Row: {
          drink_type: string | null
          purpose: string
          grinder_rpm: number | null
          grinder_name: string | null
          machine_name: string | null
          basket_g: number | null
          business_date: string
          coffee_bean_material_id: string
          created_at: string
          created_by: string
          dose_g: number
          espresso_machine_id: string | null
          extraction_time_seconds: number
          grind_setting: string
          grinder_id: string | null
          id: string
          outlet_id: string | null
          preinfusion_seconds: number | null
          pressure_bar: number | null
          taste_balance: string | null
          taste_notes: string | null
          tds_percent: number | null
          water_temp_c: number | null
          yield_g: number
        }
        Insert: {
          drink_type?: string | null
          purpose?: string
          grinder_rpm?: number | null
          grinder_name?: string | null
          machine_name?: string | null
          basket_g?: number | null
          business_date?: string
          coffee_bean_material_id: string
          created_at?: string
          created_by?: string
          dose_g: number
          espresso_machine_id?: string | null
          extraction_time_seconds: number
          grind_setting: string
          grinder_id?: string | null
          id?: string
          outlet_id?: string | null
          preinfusion_seconds?: number | null
          pressure_bar?: number | null
          taste_balance?: string | null
          taste_notes?: string | null
          tds_percent?: number | null
          water_temp_c?: number | null
          yield_g: number
        }
        Update: {
          drink_type?: string | null
          purpose?: string
          grinder_rpm?: number | null
          grinder_name?: string | null
          machine_name?: string | null
          basket_g?: number | null
          business_date?: string
          coffee_bean_material_id?: string
          created_at?: string
          created_by?: string
          dose_g?: number
          espresso_machine_id?: string | null
          extraction_time_seconds?: number
          grind_setting?: string
          grinder_id?: string | null
          id?: string
          outlet_id?: string | null
          preinfusion_seconds?: number | null
          pressure_bar?: number | null
          taste_balance?: string | null
          taste_notes?: string | null
          tds_percent?: number | null
          water_temp_c?: number | null
          yield_g?: number
        }
        Relationships: []
      }
      calibrations: {
        Row: {
          session_id: string
          dose_g: number
          yield_g: number
          extraction_time_seconds: number
          tds_percent: number | null
          taste_balance: string | null
          taste_notes: string | null
          production_no: string | null
          purpose: string
          grinder_rpm: number | null
          grinder_name: string | null
          machine_name: string | null
          grinder_id: string | null
          water_temp_c: number | null
          pressure_bar: number | null
          preinfusion_seconds: number | null
          basket_g: number | null
          espresso_machine_id: string | null
          roast_date: string | null
          business_date: string
          coffee_bean_material_id: string
          created_at: string
          created_by: string
          delete_reason: string | null
          deleted_at: string | null
          deleted_by: string | null
          grind_setting: string
          id: string
          outlet_id: string | null
          revision: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          session_id?: string
          dose_g: number
          yield_g: number
          extraction_time_seconds: number
          tds_percent?: number | null
          taste_balance?: string | null
          taste_notes?: string | null
          production_no?: string | null
          purpose?: string
          grinder_rpm?: number | null
          grinder_name?: string | null
          machine_name?: string | null
          grinder_id?: string | null
          water_temp_c?: number | null
          pressure_bar?: number | null
          preinfusion_seconds?: number | null
          basket_g?: number | null
          espresso_machine_id?: string | null
          roast_date?: string | null
          business_date?: string
          coffee_bean_material_id: string
          created_at?: string
          created_by?: string
          delete_reason?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          grind_setting: string
          id?: string
          outlet_id?: string | null
          revision?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          session_id?: string
          dose_g?: number
          yield_g?: number
          extraction_time_seconds?: number
          tds_percent?: number | null
          taste_balance?: string | null
          taste_notes?: string | null
          production_no?: string | null
          purpose?: string
          grinder_rpm?: number | null
          grinder_name?: string | null
          machine_name?: string | null
          grinder_id?: string | null
          water_temp_c?: number | null
          pressure_bar?: number | null
          preinfusion_seconds?: number | null
          basket_g?: number | null
          espresso_machine_id?: string | null
          roast_date?: string | null
          business_date?: string
          coffee_bean_material_id?: string
          created_at?: string
          created_by?: string
          delete_reason?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          grind_setting?: string
          id?: string
          outlet_id?: string | null
          revision?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "calibrations_coffee_bean_material_id_fkey"
            columns: ["coffee_bean_material_id"]
            isOneToOne: false
            referencedRelation: "material_current_costs"
            referencedColumns: ["material_id"]
          },
          {
            foreignKeyName: "calibrations_coffee_bean_material_id_fkey"
            columns: ["coffee_bean_material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calibrations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calibrations_deleted_by_fkey"
            columns: ["deleted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calibrations_outlet_id_fkey"
            columns: ["outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calibrations_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      change_requests: {
        Row: {
          action: string
          changes: Json | null
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          old_values: Json | null
          outlet_id: string | null
          reason: string | null
          requested_by: string
          review_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          revision: number
          status: string
          updated_at: string
        }
        Insert: {
          action: string
          changes?: Json | null
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          old_values?: Json | null
          outlet_id?: string | null
          reason?: string | null
          requested_by?: string
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          revision?: number
          status?: string
          updated_at?: string
        }
        Update: {
          action?: string
          changes?: Json | null
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          old_values?: Json | null
          outlet_id?: string | null
          reason?: string | null
          requested_by?: string
          review_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          revision?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "change_requests_outlet_id_fkey"
            columns: ["outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "change_requests_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "change_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      coffee_bean_options: {
        Row: {
          id: string
          is_active: boolean
          kind: string
          name_en: string
          name_ms: string | null
          name_zh: string
          sort_order: number
        }
        Insert: {
          id?: string
          is_active?: boolean
          kind: string
          name_en: string
          name_ms?: string | null
          name_zh: string
          sort_order?: number
        }
        Update: {
          id?: string
          is_active?: boolean
          kind?: string
          name_en?: string
          name_ms?: string | null
          name_zh?: string
          sort_order?: number
        }
        Relationships: []
      }
      coffee_bean_targets: {
        Row: {
          drink_type: string
          created_at: string
          dose_max_g: number
          dose_min_g: number
          material_id: string
          revision: number
          time_max_seconds: number
          time_min_seconds: number
          updated_at: string
          updated_by: string | null
          yield_max_g: number
          yield_min_g: number
        }
        Insert: {
          drink_type: string
          created_at?: string
          dose_max_g: number
          dose_min_g: number
          material_id: string
          revision?: number
          time_max_seconds: number
          time_min_seconds: number
          updated_at?: string
          updated_by?: string | null
          yield_max_g: number
          yield_min_g: number
        }
        Update: {
          drink_type?: string
          created_at?: string
          dose_max_g?: number
          dose_min_g?: number
          material_id?: string
          revision?: number
          time_max_seconds?: number
          time_min_seconds?: number
          updated_at?: string
          updated_by?: string | null
          yield_max_g?: number
          yield_min_g?: number
        }
        Relationships: []
      }
      coffee_bean_filter_targets: {
        Row: {
          created_at: string
          dose_max_g: number
          dose_min_g: number
          material_id: string
          ratio_max: number
          ratio_min: number
          revision: number
          time_max_seconds: number
          time_min_seconds: number
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          created_at?: string
          dose_max_g: number
          dose_min_g: number
          material_id: string
          ratio_max: number
          ratio_min: number
          revision?: number
          time_max_seconds: number
          time_min_seconds: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          dose_max_g?: number
          dose_min_g?: number
          material_id?: string
          ratio_max?: number
          ratio_min?: number
          revision?: number
          time_max_seconds?: number
          time_min_seconds?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      content_translations: {
        Row: {
          created_at: string
          en: string
          is_manual: boolean
          ms: string
          source: string
          source_hash: string
          updated_at: string
          updated_by: string | null
          zh: string
        }
        Insert: {
          created_at?: string
          en: string
          is_manual?: boolean
          ms: string
          source: string
          source_hash: string
          updated_at?: string
          updated_by?: string | null
          zh: string
        }
        Update: {
          created_at?: string
          en?: string
          is_manual?: boolean
          ms?: string
          source?: string
          source_hash?: string
          updated_at?: string
          updated_by?: string | null
          zh?: string
        }
        Relationships: []
      }
      cost_snapshot_lines: {
        Row: {
          conversion_id: string | null
          display_name: string
          id: string
          incomplete_reason: string | null
          line_cost: number | null
          line_type: string
          material_id: string | null
          pack_id: string | null
          packaging_item_id: string | null
          packaging_price_id: string | null
          parent_line_id: string | null
          prep_recipe_version_id: string | null
          price_version_id: string | null
          quantity: number
          snapshot_id: string
          unit: string
          unit_cost: number | null
        }
        Insert: {
          conversion_id?: string | null
          display_name: string
          id?: string
          incomplete_reason?: string | null
          line_cost?: number | null
          line_type: string
          material_id?: string | null
          pack_id?: string | null
          packaging_item_id?: string | null
          packaging_price_id?: string | null
          parent_line_id?: string | null
          prep_recipe_version_id?: string | null
          price_version_id?: string | null
          quantity: number
          snapshot_id: string
          unit: string
          unit_cost?: number | null
        }
        Update: {
          conversion_id?: string | null
          display_name?: string
          id?: string
          incomplete_reason?: string | null
          line_cost?: number | null
          line_type?: string
          material_id?: string | null
          pack_id?: string | null
          packaging_item_id?: string | null
          packaging_price_id?: string | null
          parent_line_id?: string | null
          prep_recipe_version_id?: string | null
          price_version_id?: string | null
          quantity?: number
          snapshot_id?: string
          unit?: string
          unit_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "cost_snapshot_lines_conversion_id_fkey"
            columns: ["conversion_id"]
            isOneToOne: false
            referencedRelation: "material_conversions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_snapshot_lines_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "material_current_costs"
            referencedColumns: ["material_id"]
          },
          {
            foreignKeyName: "cost_snapshot_lines_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_snapshot_lines_pack_id_fkey"
            columns: ["pack_id"]
            isOneToOne: false
            referencedRelation: "material_packs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_snapshot_lines_packaging_item_id_fkey"
            columns: ["packaging_item_id"]
            isOneToOne: false
            referencedRelation: "packaging_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_snapshot_lines_packaging_price_id_fkey"
            columns: ["packaging_price_id"]
            isOneToOne: false
            referencedRelation: "packaging_prices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_snapshot_lines_parent_line_id_fkey"
            columns: ["parent_line_id"]
            isOneToOne: false
            referencedRelation: "cost_snapshot_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_snapshot_lines_prep_recipe_version_id_fkey"
            columns: ["prep_recipe_version_id"]
            isOneToOne: false
            referencedRelation: "recipe_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_snapshot_lines_price_version_id_fkey"
            columns: ["price_version_id"]
            isOneToOne: false
            referencedRelation: "material_price_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_snapshot_lines_snapshot_id_fkey"
            columns: ["snapshot_id"]
            isOneToOne: false
            referencedRelation: "cost_snapshots"
            referencedColumns: ["id"]
          },
        ]
      }
      cost_snapshots: {
        Row: {
          calculated_at: string
          calculated_by: string | null
          currency: string
          id: string
          incomplete_reasons: Json
          is_complete: boolean
          menu_id: string | null
          outlet_id: string
          reason: string
          recipe_version_id: string
          selling_price: number | null
          total_cost: number | null
        }
        Insert: {
          calculated_at?: string
          calculated_by?: string | null
          currency?: string
          id?: string
          incomplete_reasons?: Json
          is_complete: boolean
          menu_id?: string | null
          outlet_id: string
          reason: string
          recipe_version_id: string
          selling_price?: number | null
          total_cost?: number | null
        }
        Update: {
          calculated_at?: string
          calculated_by?: string | null
          currency?: string
          id?: string
          incomplete_reasons?: Json
          is_complete?: boolean
          menu_id?: string | null
          outlet_id?: string
          reason?: string
          recipe_version_id?: string
          selling_price?: number | null
          total_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "cost_snapshots_calculated_by_fkey"
            columns: ["calculated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_snapshots_menu_id_fkey"
            columns: ["menu_id"]
            isOneToOne: false
            referencedRelation: "menus"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_snapshots_outlet_id_fkey"
            columns: ["outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_snapshots_recipe_version_id_fkey"
            columns: ["recipe_version_id"]
            isOneToOne: false
            referencedRelation: "recipe_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      espresso_machines: {
        Row: {
          all_outlets: boolean
          brand: string | null
          created_at: string
          default_pressure_bar: number | null
          default_water_temp_c: number | null
          group_count: number | null
          id: string
          is_active: boolean
          model: string | null
          name: string
          notes: string | null
          revision: number
          serial_number: string | null
          updated_at: string
        }
        Insert: {
          all_outlets?: boolean
          brand?: string | null
          created_at?: string
          default_pressure_bar?: number | null
          default_water_temp_c?: number | null
          group_count?: number | null
          id?: string
          is_active?: boolean
          model?: string | null
          name: string
          notes?: string | null
          revision?: number
          serial_number?: string | null
          updated_at?: string
        }
        Update: {
          all_outlets?: boolean
          brand?: string | null
          created_at?: string
          default_pressure_bar?: number | null
          default_water_temp_c?: number | null
          group_count?: number | null
          id?: string
          is_active?: boolean
          model?: string | null
          name?: string
          notes?: string | null
          revision?: number
          serial_number?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      feedback_reports: {
        Row: {
          admin_reply: string | null
          created_at: string
          created_by: string
          description: string
          device: string | null
          id: string
          kind: string
          locale: string | null
          number: number
          page_url: string | null
          photo_paths: string[]
          reject_reasons: string[]
          replied_at: string | null
          replied_by: string | null
          revision: number
          status: string
          title: string
          updated_at: string
          user_agent: string | null
        }
        Insert: {
          admin_reply?: string | null
          created_at?: string
          created_by?: string
          description: string
          device?: string | null
          id?: string
          kind: string
          locale?: string | null
          number?: number
          page_url?: string | null
          photo_paths?: string[]
          reject_reasons?: string[]
          replied_at?: string | null
          replied_by?: string | null
          revision?: number
          status?: string
          title: string
          updated_at?: string
          user_agent?: string | null
        }
        Update: {
          admin_reply?: string | null
          created_at?: string
          created_by?: string
          description?: string
          device?: string | null
          id?: string
          kind?: string
          locale?: string | null
          number?: number
          page_url?: string | null
          photo_paths?: string[]
          reject_reasons?: string[]
          replied_at?: string | null
          replied_by?: string | null
          revision?: number
          status?: string
          title?: string
          updated_at?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "feedback_reports_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feedback_reports_replied_by_fkey"
            columns: ["replied_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback_triage: {
        Row: {
          note: string | null
          priority: string | null
          report_id: string
          revision: number
          updated_at: string
        }
        Insert: {
          note?: string | null
          priority?: string | null
          report_id: string
          revision?: number
          updated_at?: string
        }
        Update: {
          note?: string | null
          priority?: string | null
          report_id?: string
          revision?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "feedback_triage_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: true
            referencedRelation: "feedback_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      filter_calibration_brews: {
        Row: {
          temperature: string | null
          purpose: string
          brewer_name: string | null
          grinder_rpm: number | null
          grinder_name: string | null
          beverage_g: number | null
          bloom_seconds: number | null
          bloom_water_g: number | null
          brewer_id: string | null
          business_date: string
          coffee_bean_material_id: string
          created_at: string
          created_by: string
          dose_g: number
          grind_setting: string
          grinder_id: string | null
          id: string
          outlet_id: string | null
          pour_count: number | null
          taste_balance: string | null
          taste_notes: string | null
          tds_percent: number | null
          total_time_seconds: number
          water_g: number
          water_temp_c: number | null
        }
        Insert: {
          temperature?: string | null
          purpose?: string
          brewer_name?: string | null
          grinder_rpm?: number | null
          grinder_name?: string | null
          beverage_g?: number | null
          bloom_seconds?: number | null
          bloom_water_g?: number | null
          brewer_id?: string | null
          business_date?: string
          coffee_bean_material_id: string
          created_at?: string
          created_by?: string
          dose_g: number
          grind_setting: string
          grinder_id?: string | null
          id?: string
          outlet_id?: string | null
          pour_count?: number | null
          taste_balance?: string | null
          taste_notes?: string | null
          tds_percent?: number | null
          total_time_seconds: number
          water_g: number
          water_temp_c?: number | null
        }
        Update: {
          temperature?: string | null
          purpose?: string
          brewer_name?: string | null
          grinder_rpm?: number | null
          grinder_name?: string | null
          beverage_g?: number | null
          bloom_seconds?: number | null
          bloom_water_g?: number | null
          brewer_id?: string | null
          business_date?: string
          coffee_bean_material_id?: string
          created_at?: string
          created_by?: string
          dose_g?: number
          grind_setting?: string
          grinder_id?: string | null
          id?: string
          outlet_id?: string | null
          pour_count?: number | null
          taste_balance?: string | null
          taste_notes?: string | null
          tds_percent?: number | null
          total_time_seconds?: number
          water_g?: number
          water_temp_c?: number | null
        }
        Relationships: []
      }
      filter_calibration_uses: {
        Row: {
          business_date: string
          coffee_bean_material_id: string
          filter_calibration_id: string
          grinder_id: string | null
          id: string
          outlet_id: string | null
          purpose: string
          record_deleted: boolean
          superseded_at: string | null
          superseded_by: string | null
          temperature: string
        }
        Insert: {
          business_date: string
          coffee_bean_material_id: string
          filter_calibration_id: string
          grinder_id?: string | null
          id?: string
          outlet_id?: string | null
          purpose: string
          record_deleted?: boolean
          superseded_at?: string | null
          superseded_by?: string | null
          temperature: string
        }
        Update: {
          business_date?: string
          coffee_bean_material_id?: string
          filter_calibration_id?: string
          grinder_id?: string | null
          id?: string
          outlet_id?: string | null
          purpose?: string
          record_deleted?: boolean
          superseded_at?: string | null
          superseded_by?: string | null
          temperature?: string
        }
        Relationships: []
      }
      filter_calibrations: {
        Row: {
          session_id: string
          production_no: string | null
          purpose: string
          brewer_name: string | null
          grinder_rpm: number | null
          grinder_name: string | null
          beverage_g: number | null
          bloom_seconds: number | null
          bloom_water_g: number | null
          brewer_id: string | null
          business_date: string
          coffee_bean_material_id: string
          created_at: string
          created_by: string
          delete_reason: string | null
          deleted_at: string | null
          deleted_by: string | null
          dose_g: number
          grind_setting: string
          grinder_id: string | null
          id: string
          outlet_id: string | null
          pour_count: number | null
          revision: number
          roast_date: string | null
          taste_balance: string | null
          taste_notes: string | null
          tds_percent: number | null
          total_time_seconds: number
          updated_at: string
          updated_by: string | null
          water_g: number
          water_temp_c: number | null
        }
        Insert: {
          session_id?: string
          production_no?: string | null
          purpose?: string
          brewer_name?: string | null
          grinder_rpm?: number | null
          grinder_name?: string | null
          beverage_g?: number | null
          bloom_seconds?: number | null
          bloom_water_g?: number | null
          brewer_id?: string | null
          business_date?: string
          coffee_bean_material_id: string
          created_at?: string
          created_by?: string
          delete_reason?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          dose_g: number
          grind_setting: string
          grinder_id?: string | null
          id?: string
          outlet_id?: string | null
          pour_count?: number | null
          revision?: number
          roast_date?: string | null
          taste_balance?: string | null
          taste_notes?: string | null
          tds_percent?: number | null
          total_time_seconds: number
          updated_at?: string
          updated_by?: string | null
          water_g: number
          water_temp_c?: number | null
        }
        Update: {
          session_id?: string
          production_no?: string | null
          purpose?: string
          brewer_name?: string | null
          grinder_rpm?: number | null
          grinder_name?: string | null
          beverage_g?: number | null
          bloom_seconds?: number | null
          bloom_water_g?: number | null
          brewer_id?: string | null
          business_date?: string
          coffee_bean_material_id?: string
          created_at?: string
          created_by?: string
          delete_reason?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          dose_g?: number
          grind_setting?: string
          grinder_id?: string | null
          id?: string
          outlet_id?: string | null
          pour_count?: number | null
          revision?: number
          roast_date?: string | null
          taste_balance?: string | null
          taste_notes?: string | null
          tds_percent?: number | null
          total_time_seconds?: number
          updated_at?: string
          updated_by?: string | null
          water_g?: number
          water_temp_c?: number | null
        }
        Relationships: []
      }
      grinders: {
        Row: {
          all_outlets: boolean
          brand: string | null
          burr_size_mm: number | null
          burr_type: string | null
          created_at: string
          id: string
          is_active: boolean
          model: string | null
          name: string
          notes: string | null
          revision: number
          rpm_adjustable: boolean
          rpm_max: number | null
          rpm_min: number | null
          scale_max: number | null
          scale_min: number | null
          scale_type: string
          serial_number: string | null
          updated_at: string
        }
        Insert: {
          all_outlets?: boolean
          brand?: string | null
          burr_size_mm?: number | null
          burr_type?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          model?: string | null
          name: string
          notes?: string | null
          revision?: number
          rpm_adjustable?: boolean
          rpm_max?: number | null
          rpm_min?: number | null
          scale_max?: number | null
          scale_min?: number | null
          scale_type?: string
          serial_number?: string | null
          updated_at?: string
        }
        Update: {
          all_outlets?: boolean
          brand?: string | null
          burr_size_mm?: number | null
          burr_type?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          model?: string | null
          name?: string
          notes?: string | null
          revision?: number
          rpm_adjustable?: boolean
          rpm_max?: number | null
          rpm_min?: number | null
          scale_max?: number | null
          scale_min?: number | null
          scale_type?: string
          serial_number?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      identity_access_log: {
        Row: {
          accessed_at: string
          accessed_by: string
          id: number
          user_id: string
        }
        Insert: {
          accessed_at?: string
          accessed_by: string
          id?: never
          user_id: string
        }
        Update: {
          accessed_at?: string
          accessed_by?: string
          id?: never
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "identity_access_log_accessed_by_fkey"
            columns: ["accessed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "identity_access_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      invitation_outlets: {
        Row: {
          invitation_id: string
          outlet_id: string
        }
        Insert: {
          invitation_id: string
          outlet_id: string
        }
        Update: {
          invitation_id?: string
          outlet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invitation_outlets_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "invitations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitation_outlets_outlet_id_fkey"
            columns: ["outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
        ]
      }
      invitations: {
        Row: {
          accepted_at: string | null
          accepted_user_id: string | null
          created_at: string
          email: string
          email_normalized: string | null
          expires_at: string
          id: string
          invited_by: string | null
          revoked_at: string | null
          role: Database["public"]["Enums"]["user_role"]
          status: Database["public"]["Enums"]["invitation_status"]
          token_hash: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_user_id?: string | null
          created_at?: string
          email: string
          email_normalized?: string | null
          expires_at?: string
          id?: string
          invited_by?: string | null
          revoked_at?: string | null
          role: Database["public"]["Enums"]["user_role"]
          status?: Database["public"]["Enums"]["invitation_status"]
          token_hash: string
        }
        Update: {
          accepted_at?: string | null
          accepted_user_id?: string | null
          created_at?: string
          email?: string
          email_normalized?: string | null
          expires_at?: string
          id?: string
          invited_by?: string | null
          revoked_at?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          status?: Database["public"]["Enums"]["invitation_status"]
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "invitations_accepted_user_id_fkey"
            columns: ["accepted_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitations_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      material_conversions: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          conditions: string | null
          created_at: string
          created_by: string
          grams_per_ml: number
          id: string
          material_id: string
          revision: number
          source: string
          status: Database["public"]["Enums"]["approval_status"]
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          conditions?: string | null
          created_at?: string
          created_by?: string
          grams_per_ml: number
          id?: string
          material_id: string
          revision?: number
          source: string
          status?: Database["public"]["Enums"]["approval_status"]
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          conditions?: string | null
          created_at?: string
          created_by?: string
          grams_per_ml?: number
          id?: string
          material_id?: string
          revision?: number
          source?: string
          status?: Database["public"]["Enums"]["approval_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "material_conversions_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_conversions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_conversions_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "material_current_costs"
            referencedColumns: ["material_id"]
          },
          {
            foreignKeyName: "material_conversions_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
        ]
      }
      material_packs: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string
          description: string | null
          id: string
          material_id: string
          pack_quantity: number
          revision: number
          status: Database["public"]["Enums"]["approval_status"]
          unit: Database["public"]["Enums"]["measure_unit"]
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          material_id: string
          pack_quantity: number
          revision?: number
          status?: Database["public"]["Enums"]["approval_status"]
          unit: Database["public"]["Enums"]["measure_unit"]
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          material_id?: string
          pack_quantity?: number
          revision?: number
          status?: Database["public"]["Enums"]["approval_status"]
          unit?: Database["public"]["Enums"]["measure_unit"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "material_packs_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_packs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_packs_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "material_current_costs"
            referencedColumns: ["material_id"]
          },
          {
            foreignKeyName: "material_packs_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
        ]
      }
      material_price_versions: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string
          currency: string
          effective_from: string | null
          free_reason: string | null
          id: string
          pack_id: string
          pack_quantity: number | null
          price: number
          revision: number
          status: Database["public"]["Enums"]["approval_status"]
          unit: Database["public"]["Enums"]["measure_unit"] | null
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string
          currency?: string
          effective_from?: string | null
          free_reason?: string | null
          id?: string
          pack_id: string
          pack_quantity?: number | null
          price: number
          revision?: number
          status?: Database["public"]["Enums"]["approval_status"]
          unit?: Database["public"]["Enums"]["measure_unit"] | null
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string
          currency?: string
          effective_from?: string | null
          free_reason?: string | null
          id?: string
          pack_id?: string
          pack_quantity?: number | null
          price?: number
          revision?: number
          status?: Database["public"]["Enums"]["approval_status"]
          unit?: Database["public"]["Enums"]["measure_unit"] | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "material_price_versions_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_price_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_price_versions_pack_id_fkey"
            columns: ["pack_id"]
            isOneToOne: false
            referencedRelation: "material_packs"
            referencedColumns: ["id"]
          },
        ]
      }
      material_revisions: {
        Row: {
          abv: number | null
          bx: number | null
          created_at: string
          created_by: string
          description: string | null
          id: string
          is_coffee_bean: boolean
          material_id: string
          material_type_id: string
          photo_asset_id: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          revision: number
          status: Database["public"]["Enums"]["approval_status"]
          submitted_at: string | null
          updated_at: string
        }
        Insert: {
          abv?: number | null
          bx?: number | null
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          is_coffee_bean?: boolean
          material_id: string
          material_type_id: string
          photo_asset_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          revision?: number
          status?: Database["public"]["Enums"]["approval_status"]
          submitted_at?: string | null
          updated_at?: string
        }
        Update: {
          abv?: number | null
          bx?: number | null
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          is_coffee_bean?: boolean
          material_id?: string
          material_type_id?: string
          photo_asset_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          revision?: number
          status?: Database["public"]["Enums"]["approval_status"]
          submitted_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "material_revisions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_revisions_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "material_current_costs"
            referencedColumns: ["material_id"]
          },
          {
            foreignKeyName: "material_revisions_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_revisions_material_type_id_fkey"
            columns: ["material_type_id"]
            isOneToOne: false
            referencedRelation: "material_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_revisions_photo_asset_id_fkey"
            columns: ["photo_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_revisions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      material_types: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          revision: number
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          revision?: number
          sort_order: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          revision?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      materials: {
        Row: {
          abv: number | null
          approved_at: string | null
          approved_by: string | null
          brand: string | null
          brand_normalized: string | null
          bx: number | null
          cost_pack_id: string | null
          created_at: string
          created_by: string
          description: string | null
          id: string
          espresso_calibration: boolean
          filter_calibration: boolean
          is_coffee_bean: boolean
          material_type_id: string
          name: string
          origin: string | null
          process: string | null
          variety: string | null
          name_normalized: string | null
          no_brand: boolean
          photo_asset_id: string | null
          revision: number
          shop_variant_id: number | null
          specification: string | null
          specification_normalized: string | null
          status: Database["public"]["Enums"]["approval_status"]
          unavailable: boolean
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          abv?: number | null
          approved_at?: string | null
          approved_by?: string | null
          brand?: string | null
          brand_normalized?: string | null
          bx?: number | null
          cost_pack_id?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          espresso_calibration?: boolean
          filter_calibration?: boolean
          is_coffee_bean?: boolean
          material_type_id: string
          name: string
          origin?: string | null
          process?: string | null
          variety?: string | null
          name_normalized?: string | null
          no_brand?: boolean
          photo_asset_id?: string | null
          revision?: number
          shop_variant_id?: number | null
          specification?: string | null
          specification_normalized?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          unavailable?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          abv?: number | null
          approved_at?: string | null
          approved_by?: string | null
          brand?: string | null
          brand_normalized?: string | null
          bx?: number | null
          cost_pack_id?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          espresso_calibration?: boolean
          filter_calibration?: boolean
          is_coffee_bean?: boolean
          material_type_id?: string
          name?: string
          origin?: string | null
          process?: string | null
          variety?: string | null
          name_normalized?: string | null
          no_brand?: boolean
          photo_asset_id?: string | null
          revision?: number
          shop_variant_id?: number | null
          specification?: string | null
          specification_normalized?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          unavailable?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "materials_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "materials_cost_pack_fk"
            columns: ["cost_pack_id", "id"]
            isOneToOne: false
            referencedRelation: "material_packs"
            referencedColumns: ["id", "material_id"]
          },
          {
            foreignKeyName: "materials_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "materials_material_type_id_fkey"
            columns: ["material_type_id"]
            isOneToOne: false
            referencedRelation: "material_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "materials_photo_asset_id_fkey"
            columns: ["photo_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "materials_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      media_assets: {
        Row: {
          bucket: string
          created_at: string
          created_by: string
          height: number | null
          id: string
          mime_type: string
          object_path: string
          owner_outlet_id: string | null
          revision: number
          size_bytes: number
          updated_at: string
          upload_status: string
          width: number | null
        }
        Insert: {
          bucket?: string
          created_at?: string
          created_by?: string
          height?: number | null
          id?: string
          mime_type: string
          object_path: string
          owner_outlet_id?: string | null
          revision?: number
          size_bytes: number
          updated_at?: string
          upload_status?: string
          width?: number | null
        }
        Update: {
          bucket?: string
          created_at?: string
          created_by?: string
          height?: number | null
          id?: string
          mime_type?: string
          object_path?: string
          owner_outlet_id?: string | null
          revision?: number
          size_bytes?: number
          updated_at?: string
          upload_status?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "media_assets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_assets_owner_outlet_id_fkey"
            columns: ["owner_outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_categories: {
        Row: {
          created_at: string
          created_by: string
          id: string
          name: string
          outlet_id: string
          parent_id: string | null
          revision: number
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string
          id?: string
          name: string
          outlet_id: string
          parent_id?: string | null
          revision?: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          outlet_id?: string
          parent_id?: string | null
          revision?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_categories_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_categories_outlet_id_fkey"
            columns: ["outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "menu_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_items: {
        Row: {
          category_id: string | null
          id: string
          menu_id: string
          price: number
          recipe_id: string
          sort_order: number
        }
        Insert: {
          category_id?: string | null
          id?: string
          menu_id: string
          price: number
          recipe_id: string
          sort_order: number
        }
        Update: {
          category_id?: string | null
          id?: string
          menu_id?: string
          price?: number
          recipe_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "menu_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "menu_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_items_menu_id_fkey"
            columns: ["menu_id"]
            isOneToOne: false
            referencedRelation: "menus"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_items_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_publish_history: {
        Row: {
          actor_id: string
          created_at: string
          event: string
          id: number
          menu_id: string
          outlet_id: string
          reason: string | null
          snapshot: Json
        }
        Insert: {
          actor_id: string
          created_at?: string
          event: string
          id?: never
          menu_id: string
          outlet_id: string
          reason?: string | null
          snapshot: Json
        }
        Update: {
          actor_id?: string
          created_at?: string
          event?: string
          id?: never
          menu_id?: string
          outlet_id?: string
          reason?: string | null
          snapshot?: Json
        }
        Relationships: [
          {
            foreignKeyName: "menu_publish_history_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_publish_history_menu_id_fkey"
            columns: ["menu_id"]
            isOneToOne: false
            referencedRelation: "menus"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_publish_history_outlet_id_fkey"
            columns: ["outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_revision_items: {
        Row: {
          category_id: string | null
          id: string
          menu_revision_id: string
          price: number | null
          recipe_id: string
          sort_order: number
        }
        Insert: {
          category_id?: string | null
          id?: string
          menu_revision_id: string
          price?: number | null
          recipe_id: string
          sort_order: number
        }
        Update: {
          category_id?: string | null
          id?: string
          menu_revision_id?: string
          price?: number | null
          recipe_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "menu_revision_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "menu_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_revision_items_menu_revision_id_fkey"
            columns: ["menu_revision_id"]
            isOneToOne: false
            referencedRelation: "menu_revisions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_revision_items_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_revisions: {
        Row: {
          created_at: string
          created_by: string
          id: string
          menu_id: string
          revision: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string
          id?: string
          menu_id: string
          revision?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          menu_id?: string
          revision?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "menu_revisions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_revisions_menu_id_fkey"
            columns: ["menu_id"]
            isOneToOne: true
            referencedRelation: "menus"
            referencedColumns: ["id"]
          },
        ]
      }
      menus: {
        Row: {
          created_at: string
          created_by: string
          id: string
          name: string
          outlet_id: string
          published_at: string | null
          published_by: string | null
          revision: number
          status: Database["public"]["Enums"]["menu_status"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string
          id?: string
          name: string
          outlet_id: string
          published_at?: string | null
          published_by?: string | null
          revision?: number
          status?: Database["public"]["Enums"]["menu_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          name?: string
          outlet_id?: string
          published_at?: string | null
          published_by?: string | null
          revision?: number
          status?: Database["public"]["Enums"]["menu_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "menus_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menus_outlet_id_fkey"
            columns: ["outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menus_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      option_labels: {
        Row: {
          label_en: string
          label_ms: string | null
          label_zh: string
          option_group: string
          revision: number
          sort_order: number
          updated_at: string
          value: string
        }
        Insert: {
          label_en: string
          label_ms?: string | null
          label_zh: string
          option_group: string
          revision?: number
          sort_order: number
          updated_at?: string
          value: string
        }
        Update: {
          label_en?: string
          label_ms?: string | null
          label_zh?: string
          option_group?: string
          revision?: number
          sort_order?: number
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      outlet_equipment: {
        Row: {
          brewer_id: string | null
          created_at: string
          espresso_machine_id: string | null
          grinder_id: string | null
          id: string
          outlet_id: string
        }
        Insert: {
          brewer_id?: string | null
          created_at?: string
          espresso_machine_id?: string | null
          grinder_id?: string | null
          id?: string
          outlet_id: string
        }
        Update: {
          brewer_id?: string | null
          created_at?: string
          espresso_machine_id?: string | null
          grinder_id?: string | null
          id?: string
          outlet_id?: string
        }
        Relationships: []
      }
      outlets: {
        Row: {
          code: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          revision: number
          sort_order: number
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          revision?: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          revision?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      packaging_items: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          brand: string | null
          brand_normalized: string | null
          created_at: string
          created_by: string
          description: string | null
          id: string
          name: string
          name_normalized: string | null
          revision: number
          status: Database["public"]["Enums"]["approval_status"]
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          brand?: string | null
          brand_normalized?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          name: string
          name_normalized?: string | null
          revision?: number
          status?: Database["public"]["Enums"]["approval_status"]
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          brand?: string | null
          brand_normalized?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          name?: string
          name_normalized?: string | null
          revision?: number
          status?: Database["public"]["Enums"]["approval_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "packaging_items_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packaging_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      packaging_prices: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          created_by: string
          currency: string
          effective_from: string | null
          free_reason: string | null
          id: string
          packaging_item_id: string
          price_per_piece: number
          revision: number
          status: Database["public"]["Enums"]["approval_status"]
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string
          currency?: string
          effective_from?: string | null
          free_reason?: string | null
          id?: string
          packaging_item_id: string
          price_per_piece: number
          revision?: number
          status?: Database["public"]["Enums"]["approval_status"]
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          created_by?: string
          currency?: string
          effective_from?: string | null
          free_reason?: string | null
          id?: string
          packaging_item_id?: string
          price_per_piece?: number
          revision?: number
          status?: Database["public"]["Enums"]["approval_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "packaging_prices_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packaging_prices_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "packaging_prices_packaging_item_id_fkey"
            columns: ["packaging_item_id"]
            isOneToOne: false
            referencedRelation: "packaging_items"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          activated_at: string | null
          created_at: string
          deactivated_at: string | null
          email: string
          email_normalized: string | null
          is_super_admin: boolean
          full_name: string
          id: string
          locale: Database["public"]["Enums"]["app_locale"]
          revision: number
          role: Database["public"]["Enums"]["user_role"]
          status: Database["public"]["Enums"]["user_status"]
          updated_at: string
        }
        Insert: {
          activated_at?: string | null
          created_at?: string
          deactivated_at?: string | null
          email: string
          email_normalized?: string | null
          is_super_admin?: boolean
          full_name: string
          id: string
          locale?: Database["public"]["Enums"]["app_locale"]
          revision?: number
          role: Database["public"]["Enums"]["user_role"]
          status?: Database["public"]["Enums"]["user_status"]
          updated_at?: string
        }
        Update: {
          activated_at?: string | null
          created_at?: string
          deactivated_at?: string | null
          email?: string
          email_normalized?: string | null
          is_super_admin?: boolean
          full_name?: string
          id?: string
          locale?: Database["public"]["Enums"]["app_locale"]
          revision?: number
          role?: Database["public"]["Enums"]["user_role"]
          status?: Database["public"]["Enums"]["user_status"]
          updated_at?: string
        }
        Relationships: []
      }
      recipe_copy_provenance: {
        Row: {
          copied_at: string
          copied_by: string
          id: string
          idempotency_key: string | null
          source_outlet_id: string
          source_recipe_id: string
          source_version_id: string
          target_recipe_id: string
          target_version_id: string
        }
        Insert: {
          copied_at?: string
          copied_by: string
          id?: string
          idempotency_key?: string | null
          source_outlet_id: string
          source_recipe_id: string
          source_version_id: string
          target_recipe_id: string
          target_version_id: string
        }
        Update: {
          copied_at?: string
          copied_by?: string
          id?: string
          idempotency_key?: string | null
          source_outlet_id?: string
          source_recipe_id?: string
          source_version_id?: string
          target_recipe_id?: string
          target_version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipe_copy_provenance_copied_by_fkey"
            columns: ["copied_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_copy_provenance_source_outlet_id_fkey"
            columns: ["source_outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_copy_provenance_source_recipe_id_fkey"
            columns: ["source_recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_copy_provenance_source_version_id_fkey"
            columns: ["source_version_id"]
            isOneToOne: false
            referencedRelation: "recipe_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_copy_provenance_target_recipe_id_fkey"
            columns: ["target_recipe_id"]
            isOneToOne: true
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_copy_provenance_target_version_id_fkey"
            columns: ["target_version_id"]
            isOneToOne: false
            referencedRelation: "recipe_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      recipe_ingredients: {
        Row: {
          id: string
          material_id: string | null
          notes: string | null
          prep_recipe_id: string | null
          quantity: number | null
          recipe_version_id: string
          sort_order: number
          unit: Database["public"]["Enums"]["measure_unit"] | null
        }
        Insert: {
          id?: string
          material_id?: string | null
          notes?: string | null
          prep_recipe_id?: string | null
          quantity?: number | null
          recipe_version_id: string
          sort_order: number
          unit?: Database["public"]["Enums"]["measure_unit"] | null
        }
        Update: {
          id?: string
          material_id?: string | null
          notes?: string | null
          prep_recipe_id?: string | null
          quantity?: number | null
          recipe_version_id?: string
          sort_order?: number
          unit?: Database["public"]["Enums"]["measure_unit"] | null
        }
        Relationships: [
          {
            foreignKeyName: "recipe_ingredients_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "material_current_costs"
            referencedColumns: ["material_id"]
          },
          {
            foreignKeyName: "recipe_ingredients_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_ingredients_prep_recipe_id_fkey"
            columns: ["prep_recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_ingredients_recipe_version_id_fkey"
            columns: ["recipe_version_id"]
            isOneToOne: false
            referencedRelation: "recipe_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      recipe_media: {
        Row: {
          id: string
          media_asset_id: string
          recipe_version_id: string
          sort_order: number
        }
        Insert: {
          id?: string
          media_asset_id: string
          recipe_version_id: string
          sort_order: number
        }
        Update: {
          id?: string
          media_asset_id?: string
          recipe_version_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "recipe_media_media_asset_id_fkey"
            columns: ["media_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_media_recipe_version_id_fkey"
            columns: ["recipe_version_id"]
            isOneToOne: false
            referencedRelation: "recipe_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      recipe_outlets: {
        Row: {
          outlet_id: string
          recipe_id: string
        }
        Insert: {
          outlet_id: string
          recipe_id: string
        }
        Update: {
          outlet_id?: string
          recipe_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipe_outlets_outlet_id_fkey"
            columns: ["outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_outlets_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
        ]
      }
      recipe_packaging: {
        Row: {
          id: string
          packaging_item_id: string
          pieces: number
          recipe_version_id: string
          sort_order: number
        }
        Insert: {
          id?: string
          packaging_item_id: string
          pieces: number
          recipe_version_id: string
          sort_order: number
        }
        Update: {
          id?: string
          packaging_item_id?: string
          pieces?: number
          recipe_version_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "recipe_packaging_packaging_item_id_fkey"
            columns: ["packaging_item_id"]
            isOneToOne: false
            referencedRelation: "packaging_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_packaging_recipe_version_id_fkey"
            columns: ["recipe_version_id"]
            isOneToOne: false
            referencedRelation: "recipe_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      recipe_steps: {
        Row: {
          id: string
          instruction: string
          media_asset_id: string | null
          recipe_version_id: string
          step_no: number
        }
        Insert: {
          id?: string
          instruction?: string
          media_asset_id?: string | null
          recipe_version_id: string
          step_no: number
        }
        Update: {
          id?: string
          instruction?: string
          media_asset_id?: string | null
          recipe_version_id?: string
          step_no?: number
        }
        Relationships: [
          {
            foreignKeyName: "recipe_steps_media_asset_id_fkey"
            columns: ["media_asset_id"]
            isOneToOne: false
            referencedRelation: "media_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_steps_recipe_version_id_fkey"
            columns: ["recipe_version_id"]
            isOneToOne: false
            referencedRelation: "recipe_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      recipe_tag_history: {
        Row: {
          last_used_at: string
          name: string
          user_id: string
        }
        Insert: {
          last_used_at?: string
          name: string
          user_id?: string
        }
        Update: {
          last_used_at?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      recipe_versions: {
        Row: {
          appearance_notes: string | null
          approved_at: string | null
          approved_by: string | null
          based_on_version_id: string | null
          change_summary: string | null
          created_at: string
          created_by: string
          cup_type: string | null
          garnish: string | null
          id: string
          product_name: string | null
          purpose: Database["public"]["Enums"]["recipe_purpose"]
          recipe_id: string
          revision: number
          serving_size: string | null
          shelf_life: string | null
          status: Database["public"]["Enums"]["approval_status"]
          storage_method: string | null
          style: Database["public"]["Enums"]["beverage_style"] | null
          submitted_at: string | null
          submitted_by: string | null
          taste_bitter: number | null
          taste_earthy: number | null
          taste_funky: number | null
          taste_oily: number | null
          taste_salty: number | null
          taste_smoky: number | null
          taste_sour: number | null
          taste_spicy: number | null
          taste_sweet: number | null
          taste_umami: number | null
          taste_zesty: number | null
          tasting_notes: string | null
          introduction: string | null
          tags: string[]
          temperature: Database["public"]["Enums"]["beverage_temp"] | null
          updated_at: string
          updated_by: string | null
          version_no: number
          yield_quantity: number | null
          yield_unit: Database["public"]["Enums"]["measure_unit"] | null
        }
        Insert: {
          appearance_notes?: string | null
          approved_at?: string | null
          approved_by?: string | null
          based_on_version_id?: string | null
          change_summary?: string | null
          created_at?: string
          created_by?: string
          cup_type?: string | null
          garnish?: string | null
          id?: string
          product_name?: string | null
          purpose?: Database["public"]["Enums"]["recipe_purpose"]
          recipe_id: string
          revision?: number
          serving_size?: string | null
          shelf_life?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          storage_method?: string | null
          style?: Database["public"]["Enums"]["beverage_style"] | null
          submitted_at?: string | null
          submitted_by?: string | null
          taste_bitter?: number | null
          taste_earthy?: number | null
          taste_funky?: number | null
          taste_oily?: number | null
          taste_salty?: number | null
          taste_smoky?: number | null
          taste_sour?: number | null
          taste_spicy?: number | null
          taste_sweet?: number | null
          taste_umami?: number | null
          taste_zesty?: number | null
          tasting_notes?: string | null
          introduction?: string | null
          tags?: string[]
          temperature?: Database["public"]["Enums"]["beverage_temp"] | null
          updated_at?: string
          updated_by?: string | null
          version_no: number
          yield_quantity?: number | null
          yield_unit?: Database["public"]["Enums"]["measure_unit"] | null
        }
        Update: {
          appearance_notes?: string | null
          approved_at?: string | null
          approved_by?: string | null
          based_on_version_id?: string | null
          change_summary?: string | null
          created_at?: string
          created_by?: string
          cup_type?: string | null
          garnish?: string | null
          id?: string
          product_name?: string | null
          purpose?: Database["public"]["Enums"]["recipe_purpose"]
          recipe_id?: string
          revision?: number
          serving_size?: string | null
          shelf_life?: string | null
          status?: Database["public"]["Enums"]["approval_status"]
          storage_method?: string | null
          style?: Database["public"]["Enums"]["beverage_style"] | null
          submitted_at?: string | null
          submitted_by?: string | null
          taste_bitter?: number | null
          taste_earthy?: number | null
          taste_funky?: number | null
          taste_oily?: number | null
          taste_salty?: number | null
          taste_smoky?: number | null
          taste_sour?: number | null
          taste_spicy?: number | null
          taste_sweet?: number | null
          taste_umami?: number | null
          taste_zesty?: number | null
          tasting_notes?: string | null
          introduction?: string | null
          tags?: string[]
          temperature?: Database["public"]["Enums"]["beverage_temp"] | null
          updated_at?: string
          updated_by?: string | null
          version_no?: number
          yield_quantity?: number | null
          yield_unit?: Database["public"]["Enums"]["measure_unit"] | null
        }
        Relationships: [
          {
            foreignKeyName: "recipe_versions_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_versions_based_on_version_id_fkey"
            columns: ["based_on_version_id"]
            isOneToOne: false
            referencedRelation: "recipe_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_versions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_versions_recipe_id_fkey"
            columns: ["recipe_id"]
            isOneToOne: false
            referencedRelation: "recipes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_versions_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipe_versions_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      recipes: {
        Row: {
          all_outlets: boolean
          created_at: string
          created_by: string
          current_approved_version_id: string | null
          id: string
          is_prep: boolean
          outlet_id: string
          revision: number
          status: Database["public"]["Enums"]["record_status"]
          updated_at: string
        }
        Insert: {
          all_outlets?: boolean
          created_at?: string
          created_by?: string
          current_approved_version_id?: string | null
          id?: string
          is_prep?: boolean
          outlet_id: string
          revision?: number
          status?: Database["public"]["Enums"]["record_status"]
          updated_at?: string
        }
        Update: {
          all_outlets?: boolean
          created_at?: string
          created_by?: string
          current_approved_version_id?: string | null
          id?: string
          is_prep?: boolean
          outlet_id?: string
          revision?: number
          status?: Database["public"]["Enums"]["record_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recipes_current_version_fk"
            columns: ["current_approved_version_id", "id"]
            isOneToOne: false
            referencedRelation: "recipe_versions"
            referencedColumns: ["id", "recipe_id"]
          },
          {
            foreignKeyName: "recipes_outlet_id_fkey"
            columns: ["outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
        ]
      }
      survey_invitees: {
        Row: {
          survey_id: string
          user_id: string
        }
        Insert: {
          survey_id: string
          user_id: string
        }
        Update: {
          survey_id?: string
          user_id?: string
        }
        Relationships: []
      }
      survey_responses: {
        Row: {
          comment: string | null
          created_at: string
          device_id: string | null
          drink: string
          flavor_tags: string[]
          hidden: boolean
          id: string
          ip_hash: string | null
          milk_amount: string | null
          respondent_id: string | null
          scores: Json
          survey_id: string
        }
        Insert: {
          comment?: string | null
          created_at?: string
          device_id?: string | null
          drink: string
          flavor_tags?: string[]
          hidden?: boolean
          id?: string
          ip_hash?: string | null
          milk_amount?: string | null
          respondent_id?: string | null
          scores: Json
          survey_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          device_id?: string | null
          drink?: string
          flavor_tags?: string[]
          hidden?: boolean
          id?: string
          ip_hash?: string | null
          milk_amount?: string | null
          respondent_id?: string | null
          scores?: Json
          survey_id?: string
        }
        Relationships: []
      }
      surveys: {
        Row: {
          audience: string
          calibration_id: string | null
          closed_at: string | null
          closes_at: string
          created_at: string
          created_by: string
          drinks: string[]
          filter_calibration_id: string | null
          id: string
          max_responses: number
          note: string | null
          outlet_id: string | null
          outlet_ids: string[]
          recipe_id: string | null
          revision: number
          subject_type: string
          title: string | null
          token: string
          report_token: string | null
          updated_at: string
        }
        Insert: {
          audience: string
          calibration_id?: string | null
          closed_at?: string | null
          closes_at?: string
          created_at?: string
          created_by?: string
          drinks: string[]
          filter_calibration_id?: string | null
          id?: string
          max_responses?: number
          note?: string | null
          outlet_id?: string | null
          outlet_ids?: string[]
          recipe_id?: string | null
          revision?: number
          subject_type: string
          title?: string | null
          token?: string
          report_token?: string | null
          updated_at?: string
        }
        Update: {
          audience?: string
          calibration_id?: string | null
          closed_at?: string | null
          closes_at?: string
          created_at?: string
          created_by?: string
          drinks?: string[]
          filter_calibration_id?: string | null
          id?: string
          max_responses?: number
          note?: string | null
          outlet_id?: string | null
          outlet_ids?: string[]
          recipe_id?: string | null
          revision?: number
          subject_type?: string
          title?: string | null
          token?: string
          report_token?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      user_identity: {
        Row: {
          created_at: string
          document_last4: string
          document_number_encrypted: string
          document_type: Database["public"]["Enums"]["id_document_type"]
          revision: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          document_last4: string
          document_number_encrypted: string
          document_type: Database["public"]["Enums"]["id_document_type"]
          revision?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          document_last4?: string
          document_number_encrypted?: string
          document_type?: Database["public"]["Enums"]["id_document_type"]
          revision?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_identity_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_outlets: {
        Row: {
          created_at: string
          outlet_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          outlet_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          outlet_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_outlets_outlet_id_fkey"
            columns: ["outlet_id"]
            isOneToOne: false
            referencedRelation: "outlets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_outlets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      material_current_costs: {
        Row: {
          material_id: string | null
          pack_id: string | null
          pack_quantity: number | null
          price: number | null
          price_version_id: string | null
          reason: string | null
          unit: Database["public"]["Enums"]["measure_unit"] | null
          unit_cost: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      set_equipment_outlets: {
        Args: { p_kind: string; p_equipment_id: string; p_all_outlets: boolean; p_outlet_ids: string[] }
        Returns: undefined
      }
      save_espresso_calibration: {
        Args: { p_record: Json; p_uses: string[]; p_replace: string[] | null }
        Returns: string
      }
      save_filter_calibration: {
        Args: { p_record: Json; p_uses: string[]; p_replace: string[] | null }
        Returns: string
      }
      edit_espresso_calibrations: {
        Args: { p_session: string; p_updates: Json; p_finals: Json }
        Returns: undefined
      }
      edit_filter_calibrations: {
        Args: { p_session: string; p_updates: Json; p_finals: Json }
        Returns: undefined
      }
      save_espresso_calibrations: {
        Args: { p_finals: Json }
        Returns: string[]
      }
      save_filter_calibrations: {
        Args: { p_finals: Json }
        Returns: string[]
      }
      admin_update_user: {
        Args: {
          p_expected_revision: number
          p_full_name?: string
          p_outlet_ids: string[]
          p_role: Database["public"]["Enums"]["user_role"]
          p_status: Database["public"]["Enums"]["user_status"]
          p_user_id: string
        }
        Returns: undefined
      }
      approvable_requester_ids: { Args: never; Returns: string[] }
      approve_material: { Args: { p_material_id: string }; Returns: undefined }
      approve_material_pack: { Args: { p_pack_id: string }; Returns: undefined }
      approve_material_price: {
        Args: { p_price_id: string }
        Returns: undefined
      }
      approve_packaging_item: {
        Args: { p_item_id: string }
        Returns: undefined
      }
      approve_packaging_price: {
        Args: { p_price_id: string }
        Returns: undefined
      }
      approve_recipe_version: {
        Args: { p_idempotency_key: string; p_version_id: string }
        Returns: Json
      }
      archive_menu: {
        Args: { p_menu_id: string; p_reason?: string }
        Returns: undefined
      }
      bulk_review_material_requests: {
        Args: { p_approve: boolean; p_items: Json }
        Returns: Json
      }
      calculate_recipe_cost: { Args: { p_version_id: string }; Returns: Json }
      copy_recipe: {
        Args: {
          p_idempotency_key: string
          p_prep_mapping: Json
          p_product_name: string
          p_source_recipe_id: string
          p_source_version_id?: string
          p_target_outlet_id: string
        }
        Returns: Json
      }
      create_invitation: {
        Args: {
          p_email: string
          p_outlet_ids: string[]
          p_role: Database["public"]["Enums"]["user_role"]
        }
        Returns: {
          expires_at: string
          invitation_id: string
          token: string
        }[]
      }
      create_recipe: {
        Args: {
          p_all_outlets: boolean
          p_is_prep: boolean
          p_outlet_ids: string[]
          p_product_name: string
        }
        Returns: string
      }
      create_recipe_version: { Args: { p_recipe_id: string }; Returns: string }
      get_survey: { Args: { p_token: string; p_device_id?: string | null }; Returns: Json }
      submit_survey_response: {
        Args: {
          p_comment: string | null
          p_device_id: string | null
          p_drink: string
          p_flavor_tags: string[]
          p_ip_hash: string | null
          p_milk_amount: string | null
          p_scores: Json
          p_token: string
        }
        Returns: undefined
      }
      survey_invitee_status: {
        Args: { p_survey_id: string }
        Returns: { id: string; full_name: string; answered: boolean }[]
      }
      survey_outlet_people: {
        Args: { p_outlet_id: string }
        Returns: { id: string; full_name: string; role: Database["public"]["Enums"]["user_role"] }[]
      }
      get_invitation: {
        Args: { p_token: string }
        Returns: {
          email: string
          expires_at: string
          outlet_names: string[]
          role: Database["public"]["Enums"]["user_role"]
          status: Database["public"]["Enums"]["invitation_status"]
        }[]
      }
      delete_invitations: { Args: { p_email: string }; Returns: number }
      delete_survey: { Args: { p_survey_id: string }; Returns: undefined }
      share_survey_report: { Args: { p_survey_id: string }; Returns: string }
      get_survey_report: { Args: { p_token: string }; Returns: Json }
      publish_exam: { Args: { p_exam_id: string }; Returns: undefined }
      delete_exam: { Args: { p_exam_id: string }; Returns: undefined }
      grant_exam_retake: { Args: { p_exam_id: string; p_user_id: string }; Returns: undefined }
      start_exam: { Args: { p_exam_id: string }; Returns: string }
      get_exam_attempt: { Args: { p_attempt_id: string }; Returns: Json }
      save_exam_answer: { Args: { p_attempt_id: string; p_question_id: string; p_selected: string[] }; Returns: undefined }
      note_exam_tab_switch: { Args: { p_attempt_id: string }; Returns: undefined }
      submit_exam_attempt: { Args: { p_attempt_id: string }; Returns: Json }
      my_exams: { Args: never; Returns: Json }
      my_exam_result: { Args: { p_exam_id: string }; Returns: Json }
      exam_results: { Args: { p_exam_id: string }; Returns: Json }
      exam_attempt_detail: { Args: { p_attempt_id: string }; Returns: Json }
      delete_material_draft: { Args: { p_material_id: string }; Returns: undefined }
      delete_packaging_draft: { Args: { p_item_id: string }; Returns: undefined }
      import_materials:
        | { Args: { p_approve?: boolean; p_rows: Json }; Returns: number }
        | { Args: { p_approve: boolean; p_rows: Json; p_submit: boolean }; Returns: number }
      import_packaging_items:
        | { Args: { p_approve?: boolean; p_rows: Json }; Returns: number }
        | { Args: { p_approve: boolean; p_rows: Json; p_submit: boolean }; Returns: number }
      item_change_log: {
        Args: { p_entity_id: string; p_entity_type: string }
        Returns: {
          action: string
          actor_name: string | null
          happened_at: string
          new_values: Json | null
          old_values: Json | null
          reason: string | null
          record_id: string | null
          source: string
          table_name: string | null
        }[]
      }
      item_usage: {
        Args: { p_material_id: string | null; p_packaging_item_id: string | null }
        Returns: {
          is_prep: boolean
          outlet_name: string | null
          product_name: string | null
          recipe_id: string
          temperature: Database["public"]["Enums"]["beverage_temp"] | null
          usage: string
          via_prep_name: string | null
        }[]
      }
      request_change: {
        Args: {
          p_action: string
          p_changes?: Json | null
          p_entity_id: string
          p_entity_type: string
          p_reason?: string | null
        }
        Returns: string
      }
      restore_archived: { Args: { p_entity_id: string; p_entity_type: string }; Returns: undefined }
      undo_approval: {
        Args: { p_entity_id: string; p_entity_type: string; p_reason: string }
        Returns: undefined
      }
      review_change_request: {
        Args: { p_approve: boolean; p_reason?: string | null; p_request_id: string }
        Returns: undefined
      }
      add_beverage_style: { Args: { p_en: string; p_zh: string }; Returns: string }
      remove_setting_value: { Args: { p_group: string; p_id: string }; Returns: string }
      reorder_setting_values: { Args: { p_group: string; p_ids: string[] }; Returns: undefined }
      publish_recipe_version: {
        Args: { p_idempotency_key: string; p_revision: number; p_version_id: string }
        Returns: Json
      }
      recipe_change_log: {
        Args: { p_recipe_id: string }
        Returns: {
          action: string
          actor_name: string | null
          happened_at: string
          reason: string | null
          source: string
          version_no: number | null
        }[]
      }
      material_affected_recipe_count: {
        Args: { p_material_id: string }
        Returns: number
      }
      material_unit_cost: { Args: { p_material_id: string }; Returns: Json }
      my_business_date: { Args: never; Returns: string }
      packaging_affected_recipe_count: {
        Args: { p_packaging_item_id: string }
        Returns: number
      }
      publish_menu: { Args: { p_menu_id: string }; Returns: undefined }
      report_current_costs: {
        Args: { p_outlet_id?: string }
        Returns: {
          cost: Json
          outlet_id: string
          recipe_id: string
          version_id: string
        }[]
      }
      report_version_people: {
        Args: never
        Returns: {
          full_name: string
          id: string
        }[]
      }
      return_material: {
        Args: { p_material_id: string; p_reason: string }
        Returns: undefined
      }
      return_material_pack: {
        Args: { p_pack_id: string; p_reason: string }
        Returns: undefined
      }
      return_material_price: {
        Args: { p_price_id: string; p_reason: string }
        Returns: undefined
      }
      return_packaging_item: {
        Args: { p_item_id: string; p_reason: string }
        Returns: undefined
      }
      return_packaging_price: {
        Args: { p_price_id: string; p_reason: string }
        Returns: undefined
      }
      return_recipe_version: {
        Args: { p_reason: string; p_version_id: string }
        Returns: undefined
      }
      reveal_identity_number: { Args: { p_user_id: string }; Returns: string }
      revoke_invitation: {
        Args: { p_invitation_id: string }
        Returns: undefined
      }
      save_recipe_draft: {
        Args: { p_draft: Json; p_revision: number; p_version_id: string }
        Returns: number
      }
      save_ai_translations: { Args: { p_rows: Json }; Returns: number }
      save_manual_translation: {
        Args: { p_en: string; p_ms: string; p_source: string; p_zh: string }
        Returns: undefined
      }
      set_material_unavailable: {
        Args: { p_material_id: string; p_unavailable: boolean }
        Returns: undefined
      }
      set_my_locale: {
        Args: { p_locale: Database["public"]["Enums"]["app_locale"] }
        Returns: undefined
      }
      set_recipe_outlets: {
        Args: { p_all_outlets: boolean; p_outlet_ids: string[]; p_recipe_id: string }
        Returns: undefined
      }
      sync_shop_beans: {
        Args: { p_links: Json; p_new: Json; p_variants: Json }
        Returns: Json
      }
      sync_recipes: {
        Args: { p_content: Json; p_recipe_ids: string[] }
        Returns: Json
      }
      submit_material: { Args: { p_material_id: string }; Returns: undefined }
      submit_material_pack: { Args: { p_pack_id: string }; Returns: undefined }
      submit_material_price: {
        Args: { p_price_id: string }
        Returns: undefined
      }
      submit_packaging_item: { Args: { p_item_id: string }; Returns: undefined }
      submit_packaging_price: {
        Args: { p_price_id: string }
        Returns: undefined
      }
      submit_recipe_version: {
        Args: { p_revision: number; p_version_id: string }
        Returns: Json
      }
      unpublish_menu: {
        Args: { p_menu_id: string; p_reason?: string }
        Returns: undefined
      }
      withdraw_material: { Args: { p_material_id: string }; Returns: undefined }
      withdraw_recipe_version: {
        Args: { p_version_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_locale: "en" | "zh-CN" | "ms"
      approval_status:
        | "DRAFT"
        | "PENDING"
        | "APPROVED"
        | "RETURNED"
        | "SUPERSEDED"
        | "ARCHIVED"
      beverage_style:
        | "COFFEE"
        | "TEA"
        | "COCKTAIL"
        | "MOCKTAIL"
        | "PREP_MATERIAL"
      beverage_temp: "HOT" | "COLD" | "FROZEN"
      id_document_type: "NRIC" | "PASSPORT"
      invitation_status: "PENDING" | "ACCEPTED" | "EXPIRED" | "REVOKED"
      measure_unit: "g" | "ml" | "nos"
      menu_status: "DRAFT" | "PUBLISHED" | "UNPUBLISHED" | "ARCHIVED"
      recipe_purpose: "RND" | "OFFICIAL_RELEASE"
      record_status: "ACTIVE" | "ARCHIVED"
      user_role: "ADMIN" | "MANAGER" | "BARISTA"
      user_status: "INVITED" | "ACTIVE" | "SUSPENDED" | "DEACTIVATED"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_locale: ["en", "zh-CN", "ms"],
      approval_status: [
        "DRAFT",
        "PENDING",
        "APPROVED",
        "RETURNED",
        "SUPERSEDED",
        "ARCHIVED",
      ],
      beverage_style: [
        "COFFEE",
        "TEA",
        "COCKTAIL",
        "MOCKTAIL",
        "PREP_MATERIAL",
      ],
      beverage_temp: ["HOT", "COLD", "FROZEN"],
      id_document_type: ["NRIC", "PASSPORT"],
      invitation_status: ["PENDING", "ACCEPTED", "EXPIRED", "REVOKED"],
      measure_unit: ["g", "ml", "nos"],
      menu_status: ["DRAFT", "PUBLISHED", "UNPUBLISHED", "ARCHIVED"],
      recipe_purpose: ["RND", "OFFICIAL_RELEASE"],
      record_status: ["ACTIVE", "ARCHIVED"],
      user_role: ["ADMIN", "MANAGER", "BARISTA"],
      user_status: ["INVITED", "ACTIVE", "SUSPENDED", "DEACTIVATED"],
    },
  },
} as const
