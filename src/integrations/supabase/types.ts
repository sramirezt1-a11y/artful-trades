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
      abandoned_cart_test_accounts: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      abandoned_carts: {
        Row: {
          created_at: string
          email: string
          items: NonNullable<Json>
          last_activity_at: string
          purchased_at: string | null
          purchased_order_id: string | null
          recordatorio_enviado_at: string | null
          recordatorio_reserva_id: string | null
          recordatorio_reservado_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          items?: NonNullable<Json>
          last_activity_at?: string
          purchased_at?: string | null
          purchased_order_id?: string | null
          recordatorio_enviado_at?: string | null
          recordatorio_reserva_id?: string | null
          recordatorio_reservado_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          items?: NonNullable<Json>
          last_activity_at?: string
          purchased_at?: string | null
          purchased_order_id?: string | null
          recordatorio_enviado_at?: string | null
          recordatorio_reserva_id?: string | null
          recordatorio_reservado_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "abandoned_carts_purchased_order_id_fkey"
            columns: ["purchased_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "abandoned_carts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      addresses: {
        Row: {
          address_line: string
          address_number: string | null
          created_at: string
          department_code: string
          district_code: string
          id: string
          is_default: boolean
          label: string | null
          postal_code: string | null
          province_code: string
          reference: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address_line: string
          address_number?: string | null
          created_at?: string
          department_code: string
          district_code: string
          id?: string
          is_default?: boolean
          label?: string | null
          postal_code?: string | null
          province_code: string
          reference?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          address_line?: string
          address_number?: string | null
          created_at?: string
          department_code?: string
          district_code?: string
          id?: string
          is_default?: boolean
          label?: string | null
          postal_code?: string | null
          province_code?: string
          reference?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "addresses_district_code_province_code_fkey"
            columns: ["district_code", "province_code"]
            isOneToOne: false
            referencedRelation: "ubigeo_districts"
            referencedColumns: ["code", "province_code"]
          },
          {
            foreignKeyName: "addresses_province_code_department_code_fkey"
            columns: ["province_code", "department_code"]
            isOneToOne: false
            referencedRelation: "ubigeo_provinces"
            referencedColumns: ["code", "department_code"]
          },
          {
            foreignKeyName: "addresses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      artisan_follows: {
        Row: {
          artisan_id: string
          buyer_id: string
          created_at: string
          id: string
          notify: boolean
        }
        ComputedFields: never
        Insert: {
          artisan_id: string
          buyer_id: string
          created_at?: string
          id?: string
          notify?: boolean
        }
        Update: {
          artisan_id?: string
          buyer_id?: string
          created_at?: string
          id?: string
          notify?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "artisan_follows_artisan_id_fkey"
            columns: ["artisan_id"]
            isOneToOne: false
            referencedRelation: "artisan_workshops"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "artisan_follows_artisan_id_fkey"
            columns: ["artisan_id"]
            isOneToOne: false
            referencedRelation: "public_artisans"
            referencedColumns: ["artisan_id"]
          },
          {
            foreignKeyName: "artisan_follows_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      artisan_order_notifications: {
        Row: {
          artisan_id: string
          created_at: string
          id: string
          order_id: string
          order_item_id: string
          order_number: number
          product_name: string
          quantity: number
          read_at: string | null
        }
        ComputedFields: never
        Insert: {
          artisan_id: string
          created_at?: string
          id?: string
          order_id: string
          order_item_id: string
          order_number: number
          product_name: string
          quantity: number
          read_at?: string | null
        }
        Update: {
          artisan_id?: string
          created_at?: string
          id?: string
          order_id?: string
          order_item_id?: string
          order_number?: number
          product_name?: string
          quantity?: number
          read_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "artisan_order_notifications_artisan_id_fkey"
            columns: ["artisan_id"]
            isOneToOne: false
            referencedRelation: "artisan_workshops"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "artisan_order_notifications_artisan_id_fkey"
            columns: ["artisan_id"]
            isOneToOne: false
            referencedRelation: "public_artisans"
            referencedColumns: ["artisan_id"]
          },
          {
            foreignKeyName: "artisan_order_notifications_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "artisan_order_notifications_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: true
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
        ]
      }
      artisan_verification_notifications: {
        Row: {
          approved_at: string
          artisan_id: string
          read_at: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string
          artisan_id: string
          read_at?: string | null
        }
        Update: {
          approved_at?: string
          artisan_id?: string
          read_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "artisan_verification_notifications_artisan_id_fkey"
            columns: ["artisan_id"]
            isOneToOne: true
            referencedRelation: "artisan_workshops"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "artisan_verification_notifications_artisan_id_fkey"
            columns: ["artisan_id"]
            isOneToOne: true
            referencedRelation: "public_artisans"
            referencedColumns: ["artisan_id"]
          },
        ]
      }
      artisan_workshops: {
        Row: {
          address_line: string | null
          address_number: string | null
          bio: string
          cover_image_path: string | null
          created_at: string
          department_code: string | null
          district_code: string | null
          facebook_url: string | null
          hidden_at: string | null
          hidden_by: string | null
          id: string
          inspiration: string | null
          instagram_url: string | null
          pickup_close: string
          pickup_days: number[]
          pickup_enabled: boolean
          pickup_open: string
          pickup_preparation_hours: number
          postal_code: string | null
          province_code: string | null
          reference: string | null
          story: string | null
          team: string | null
          tiktok_url: string | null
          user_id: string
          verification_review_note: string | null
          verification_reviewed_at: string | null
          verification_reviewed_by: string | null
          verification_status: string
          video_url: string | null
          work_meaning: string | null
          workshop_name: string
          years_experience: number | null
        }
        ComputedFields: never
        Insert: {
          address_line?: string | null
          address_number?: string | null
          bio: string
          cover_image_path?: string | null
          created_at?: string
          department_code?: string | null
          district_code?: string | null
          facebook_url?: string | null
          hidden_at?: string | null
          hidden_by?: string | null
          id?: string
          inspiration?: string | null
          instagram_url?: string | null
          pickup_close?: string
          pickup_days?: number[]
          pickup_enabled?: boolean
          pickup_open?: string
          pickup_preparation_hours?: number
          postal_code?: string | null
          province_code?: string | null
          reference?: string | null
          story?: string | null
          team?: string | null
          tiktok_url?: string | null
          user_id: string
          verification_review_note?: string | null
          verification_reviewed_at?: string | null
          verification_reviewed_by?: string | null
          verification_status?: string
          video_url?: string | null
          work_meaning?: string | null
          workshop_name: string
          years_experience?: number | null
        }
        Update: {
          address_line?: string | null
          address_number?: string | null
          bio?: string
          cover_image_path?: string | null
          created_at?: string
          department_code?: string | null
          district_code?: string | null
          facebook_url?: string | null
          hidden_at?: string | null
          hidden_by?: string | null
          id?: string
          inspiration?: string | null
          instagram_url?: string | null
          pickup_close?: string
          pickup_days?: number[]
          pickup_enabled?: boolean
          pickup_open?: string
          pickup_preparation_hours?: number
          postal_code?: string | null
          province_code?: string | null
          reference?: string | null
          story?: string | null
          team?: string | null
          tiktok_url?: string | null
          user_id?: string
          verification_review_note?: string | null
          verification_reviewed_at?: string | null
          verification_reviewed_by?: string | null
          verification_status?: string
          video_url?: string | null
          work_meaning?: string | null
          workshop_name?: string
          years_experience?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "artisan_workshops_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workshop_district_fk"
            columns: ["district_code", "province_code"]
            isOneToOne: false
            referencedRelation: "ubigeo_districts"
            referencedColumns: ["code", "province_code"]
          },
          {
            foreignKeyName: "workshop_province_fk"
            columns: ["province_code", "department_code"]
            isOneToOne: false
            referencedRelation: "ubigeo_provinces"
            referencedColumns: ["code", "department_code"]
          },
        ]
      }
      cart_items: {
        Row: {
          created_at: string
          id: string
          product_id: string
          quantity: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          product_id: string
          quantity: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          product_id?: string
          quantity?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cart_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cart_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          id: number
          name: string
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          id?: number
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          id?: number
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      make_artisan_order_notices: {
        Row: {
          artisan_id: string
          artisan_name: string
          buyer_name: string
          confirmed_at: string
          created_at: string
          fulfillment_method: string
          id: string
          last_error: string | null
          order_id: string
          order_number: number
          pickup_at: string | null
          products: NonNullable<Json>
          sent_at: string | null
          ship_address: string | null
          ship_reference: string | null
          status: string
          subtotal: number
        }
        ComputedFields: never
        Insert: {
          artisan_id: string
          artisan_name: string
          buyer_name: string
          confirmed_at: string
          created_at?: string
          fulfillment_method: string
          id?: string
          last_error?: string | null
          order_id: string
          order_number: number
          pickup_at?: string | null
          products: NonNullable<Json>
          sent_at?: string | null
          ship_address?: string | null
          ship_reference?: string | null
          status?: string
          subtotal: number
        }
        Update: {
          artisan_id?: string
          artisan_name?: string
          buyer_name?: string
          confirmed_at?: string
          created_at?: string
          fulfillment_method?: string
          id?: string
          last_error?: string | null
          order_id?: string
          order_number?: number
          pickup_at?: string | null
          products?: NonNullable<Json>
          sent_at?: string | null
          ship_address?: string | null
          ship_reference?: string | null
          status?: string
          subtotal?: number
        }
        Relationships: [
          {
            foreignKeyName: "make_artisan_order_notices_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      make_order_deliveries: {
        Row: {
          artisan_id: string | null
          attempts: number
          created_at: string
          event_key: string
          is_test: boolean
          last_error: string | null
          locked_until: string | null
          order_id: string | null
          payload: NonNullable<Json>
          sent_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          artisan_id?: string | null
          attempts?: number
          created_at?: string
          event_key: string
          is_test?: boolean
          last_error?: string | null
          locked_until?: string | null
          order_id?: string | null
          payload: NonNullable<Json>
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          artisan_id?: string | null
          attempts?: number
          created_at?: string
          event_key?: string
          is_test?: boolean
          last_error?: string | null
          locked_until?: string | null
          order_id?: string | null
          payload?: NonNullable<Json>
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "make_order_deliveries_artisan_id_fkey"
            columns: ["artisan_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "make_order_deliveries_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      make_purchase_confirmations: {
        Row: {
          buyer_id: string
          confirmed_at: string
          created_at: string
          id: string
          last_error: string | null
          order_id: string
          order_number: number
          products: NonNullable<Json>
          sent_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          buyer_id: string
          confirmed_at: string
          created_at?: string
          id?: string
          last_error?: string | null
          order_id: string
          order_number: number
          products: NonNullable<Json>
          sent_at?: string | null
          status?: string
        }
        Update: {
          buyer_id?: string
          confirmed_at?: string
          created_at?: string
          id?: string
          last_error?: string | null
          order_id?: string
          order_number?: number
          products?: NonNullable<Json>
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "make_purchase_confirmations_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      make_sync_settings: {
        Row: {
          enabled: boolean
          enabled_at: string | null
          id: boolean
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          enabled_at?: string | null
          id?: boolean
        }
        Update: {
          enabled?: boolean
          enabled_at?: string | null
          id?: boolean
        }
        Relationships: []
      }
      notifications: {
        Row: {
          artisan_id: string
          created_at: string
          id: string
          kind: string
          product_id: string
          read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          artisan_id: string
          created_at?: string
          id?: string
          kind?: string
          product_id: string
          read_at?: string | null
          user_id: string
        }
        Update: {
          artisan_id?: string
          created_at?: string
          id?: string
          kind?: string
          product_id?: string
          read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          artisan_id: string
          created_at: string
          fulfillment_method: string | null
          fulfillment_status: string | null
          id: string
          order_id: string
          pickup_address: string | null
          pickup_at: string | null
          pickup_delay_seen_at: string | null
          pickup_location: string | null
          pickup_workshop_name: string | null
          product_id: string | null
          product_name: string
          quantity: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          artisan_id: string
          created_at?: string
          fulfillment_method?: string | null
          fulfillment_status?: string | null
          id?: string
          order_id: string
          pickup_address?: string | null
          pickup_at?: string | null
          pickup_delay_seen_at?: string | null
          pickup_location?: string | null
          pickup_workshop_name?: string | null
          product_id?: string | null
          product_name: string
          quantity: number
          unit_price: number
        }
        Update: {
          artisan_id?: string
          created_at?: string
          fulfillment_method?: string | null
          fulfillment_status?: string | null
          id?: string
          order_id?: string
          pickup_address?: string | null
          pickup_at?: string | null
          pickup_delay_seen_at?: string | null
          pickup_location?: string | null
          pickup_workshop_name?: string | null
          product_id?: string | null
          product_name?: string
          quantity?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_artisan_id_fkey"
            columns: ["artisan_id"]
            isOneToOne: false
            referencedRelation: "artisan_workshops"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "order_items_artisan_id_fkey"
            columns: ["artisan_id"]
            isOneToOne: false
            referencedRelation: "public_artisans"
            referencedColumns: ["artisan_id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      order_status_events: {
        Row: {
          artisan_id: string | null
          buyer_seen_at: string | null
          created_at: string
          event_kind: string | null
          id: string
          note: string | null
          order_id: string
          status: Database["public"]["Enums"]["order_status"]
        }
        ComputedFields: never
        Insert: {
          artisan_id?: string | null
          buyer_seen_at?: string | null
          created_at?: string
          event_kind?: string | null
          id?: string
          note?: string | null
          order_id: string
          status: Database["public"]["Enums"]["order_status"]
        }
        Update: {
          artisan_id?: string | null
          buyer_seen_at?: string | null
          created_at?: string
          event_kind?: string | null
          id?: string
          note?: string | null
          order_id?: string
          status?: Database["public"]["Enums"]["order_status"]
        }
        Relationships: [
          {
            foreignKeyName: "order_status_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          address_id: string | null
          buyer_id: string
          card_type: string | null
          carrier: string | null
          created_at: string
          delivery_department_code: string | null
          delivery_district_code: string | null
          delivery_province_code: string | null
          id: string
          order_number: number
          paid_at: string | null
          payment_id: string | null
          payment_method: string | null
          payment_preference_id: string | null
          payment_provider: string | null
          recipient_name: string | null
          recipient_phone: string | null
          ship_address_line: string | null
          ship_address_number: string | null
          ship_label: string | null
          ship_postal_code: string | null
          ship_reference: string | null
          shipping_cost: number
          shipping_eta: string | null
          shipping_zone: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          total_weight_kg: number | null
          tracking_code: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_id?: string | null
          buyer_id: string
          card_type?: string | null
          carrier?: string | null
          created_at?: string
          delivery_department_code?: string | null
          delivery_district_code?: string | null
          delivery_province_code?: string | null
          id?: string
          order_number?: never
          paid_at?: string | null
          payment_id?: string | null
          payment_method?: string | null
          payment_preference_id?: string | null
          payment_provider?: string | null
          recipient_name?: string | null
          recipient_phone?: string | null
          ship_address_line?: string | null
          ship_address_number?: string | null
          ship_label?: string | null
          ship_postal_code?: string | null
          ship_reference?: string | null
          shipping_cost?: number
          shipping_eta?: string | null
          shipping_zone?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          subtotal?: number
          total?: number
          total_weight_kg?: number | null
          tracking_code?: string | null
          updated_at?: string
        }
        Update: {
          address_id?: string | null
          buyer_id?: string
          card_type?: string | null
          carrier?: string | null
          created_at?: string
          delivery_department_code?: string | null
          delivery_district_code?: string | null
          delivery_province_code?: string | null
          id?: string
          order_number?: never
          paid_at?: string | null
          payment_id?: string | null
          payment_method?: string | null
          payment_preference_id?: string | null
          payment_provider?: string | null
          recipient_name?: string | null
          recipient_phone?: string | null
          ship_address_line?: string | null
          ship_address_number?: string | null
          ship_label?: string | null
          ship_postal_code?: string | null
          ship_reference?: string | null
          shipping_cost?: number
          shipping_eta?: string | null
          shipping_zone?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          subtotal?: number
          total?: number
          total_weight_kg?: number | null
          tracking_code?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_address_id_fkey"
            columns: ["address_id"]
            isOneToOne: false
            referencedRelation: "addresses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          artisan_id: string
          category_id: number
          created_at: string
          description: string
          dimensions: string | null
          id: string
          image_paths: string[]
          main_image_path: string
          material: string
          materials: string[]
          name: string
          origin_department_code: string | null
          origin_district_code: string | null
          origin_province_code: string | null
          origin_uses_workshop: boolean
          price: number
          size: string | null
          status: Database["public"]["Enums"]["product_status"]
          stock: number
          subcategory_id: number
          technique: string | null
          updated_at: string
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          artisan_id: string
          category_id: number
          created_at?: string
          description: string
          dimensions?: string | null
          id?: string
          image_paths?: string[]
          main_image_path: string
          material: string
          materials?: string[]
          name: string
          origin_department_code?: string | null
          origin_district_code?: string | null
          origin_province_code?: string | null
          origin_uses_workshop?: boolean
          price: number
          size?: string | null
          status?: Database["public"]["Enums"]["product_status"]
          stock: number
          subcategory_id: number
          technique?: string | null
          updated_at?: string
          weight_kg?: number | null
        }
        Update: {
          artisan_id?: string
          category_id?: number
          created_at?: string
          description?: string
          dimensions?: string | null
          id?: string
          image_paths?: string[]
          main_image_path?: string
          material?: string
          materials?: string[]
          name?: string
          origin_department_code?: string | null
          origin_district_code?: string | null
          origin_province_code?: string | null
          origin_uses_workshop?: boolean
          price?: number
          size?: string | null
          status?: Database["public"]["Enums"]["product_status"]
          stock?: number
          subcategory_id?: number
          technique?: string | null
          updated_at?: string
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "products_artisan_id_fkey"
            columns: ["artisan_id"]
            isOneToOne: false
            referencedRelation: "artisan_workshops"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "products_artisan_id_fkey"
            columns: ["artisan_id"]
            isOneToOne: false
            referencedRelation: "public_artisans"
            referencedColumns: ["artisan_id"]
          },
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_origin_district_fk"
            columns: ["origin_district_code", "origin_province_code"]
            isOneToOne: false
            referencedRelation: "ubigeo_districts"
            referencedColumns: ["code", "province_code"]
          },
          {
            foreignKeyName: "products_origin_province_fk"
            columns: ["origin_province_code", "origin_department_code"]
            isOneToOne: false
            referencedRelation: "ubigeo_provinces"
            referencedColumns: ["code", "department_code"]
          },
          {
            foreignKeyName: "products_subcategory_id_category_id_fkey"
            columns: ["subcategory_id", "category_id"]
            isOneToOne: false
            referencedRelation: "subcategories"
            referencedColumns: ["id", "category_id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          phone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name: string
          id: string
          phone: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          phone?: string
          updated_at?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          artisan_id: string
          buyer_display: string | null
          buyer_id: string
          comment: string
          created_at: string
          id: string
          order_id: string
          product_id: string
          rating: number
        }
        ComputedFields: never
        Insert: {
          artisan_id: string
          buyer_display?: string | null
          buyer_id: string
          comment: string
          created_at?: string
          id?: string
          order_id: string
          product_id: string
          rating: number
        }
        Update: {
          artisan_id?: string
          buyer_display?: string | null
          buyer_id?: string
          comment?: string
          created_at?: string
          id?: string
          order_id?: string
          product_id?: string
          rating?: number
        }
        Relationships: [
          {
            foreignKeyName: "reviews_artisan_id_fkey"
            columns: ["artisan_id"]
            isOneToOne: false
            referencedRelation: "artisan_workshops"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "reviews_artisan_id_fkey"
            columns: ["artisan_id"]
            isOneToOne: false
            referencedRelation: "public_artisans"
            referencedColumns: ["artisan_id"]
          },
          {
            foreignKeyName: "reviews_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      shipping_rates: {
        Row: {
          base_price: number
          eta: string
          included_kg: number
          label: string
          price_per_extra_kg: number
          zone: string
        }
        ComputedFields: never
        Insert: {
          base_price: number
          eta: string
          included_kg?: number
          label: string
          price_per_extra_kg?: number
          zone: string
        }
        Update: {
          base_price?: number
          eta?: string
          included_kg?: number
          label?: string
          price_per_extra_kg?: number
          zone?: string
        }
        Relationships: []
      }
      stock_alert_cycles: {
        Row: {
          alerted: boolean
          product_id: string
        }
        ComputedFields: never
        Insert: {
          alerted?: boolean
          product_id: string
        }
        Update: {
          alerted?: boolean
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_alert_cycles_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_alert_deliveries: {
        Row: {
          artisan_id: string
          created_at: string
          id: string
          last_error: string | null
          order_id: string
          product_id: string
          product_name: string
          sent_at: string | null
          status: string
          stock: number
        }
        ComputedFields: never
        Insert: {
          artisan_id: string
          created_at?: string
          id?: string
          last_error?: string | null
          order_id: string
          product_id: string
          product_name: string
          sent_at?: string | null
          status?: string
          stock: number
        }
        Update: {
          artisan_id?: string
          created_at?: string
          id?: string
          last_error?: string | null
          order_id?: string
          product_id?: string
          product_name?: string
          sent_at?: string | null
          status?: string
          stock?: number
        }
        Relationships: [
          {
            foreignKeyName: "stock_alert_deliveries_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_alert_deliveries_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      subcategories: {
        Row: {
          category_id: number
          id: number
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          category_id: number
          id?: number
          name: string
          sort_order?: number
        }
        Update: {
          category_id?: number
          id?: number
          name?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "subcategories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      ubigeo_departments: {
        Row: {
          code: string
          name: string
        }
        ComputedFields: never
        Insert: {
          code: string
          name: string
        }
        Update: {
          code?: string
          name?: string
        }
        Relationships: []
      }
      ubigeo_districts: {
        Row: {
          code: string
          name: string
          province_code: string
        }
        ComputedFields: never
        Insert: {
          code: string
          name: string
          province_code: string
        }
        Update: {
          code?: string
          name?: string
          province_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "ubigeo_districts_province_code_fkey"
            columns: ["province_code"]
            isOneToOne: false
            referencedRelation: "ubigeo_provinces"
            referencedColumns: ["code"]
          },
        ]
      }
      ubigeo_provinces: {
        Row: {
          code: string
          department_code: string
          name: string
        }
        ComputedFields: never
        Insert: {
          code: string
          department_code: string
          name: string
        }
        Update: {
          code?: string
          department_code?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "ubigeo_provinces_department_code_fkey"
            columns: ["department_code"]
            isOneToOne: false
            referencedRelation: "ubigeo_departments"
            referencedColumns: ["code"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      welcome_deliveries: {
        Row: {
          attempts: number
          claimed_at: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          last_error: string | null
          next_attempt_at: string
          sent_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          claimed_at?: string | null
          created_at?: string
          email: string
          full_name: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          sent_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          attempts?: number
          claimed_at?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          sent_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "welcome_deliveries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      public_artisans: {
        Row: {
          artisan_id: string | null
          artisan_name: string | null
          avatar_path: string | null
          bio: string | null
          cover_image_path: string | null
          department_code: string | null
          department_name: string | null
          district_code: string | null
          district_name: string | null
          facebook_url: string | null
          inspiration: string | null
          instagram_url: string | null
          pickup_close: string | null
          pickup_days: number[] | null
          pickup_enabled: boolean | null
          pickup_open: string | null
          pickup_preparation_hours: number | null
          province_code: string | null
          province_name: string | null
          story: string | null
          team: string | null
          tiktok_url: string | null
          verification_status: string | null
          video_url: string | null
          work_meaning: string | null
          workshop_name: string | null
          years_experience: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "artisan_workshops_user_id_fkey"
            columns: ["artisan_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workshop_district_fk"
            columns: ["district_code", "province_code"]
            isOneToOne: false
            referencedRelation: "ubigeo_districts"
            referencedColumns: ["code", "province_code"]
          },
          {
            foreignKeyName: "workshop_province_fk"
            columns: ["province_code", "department_code"]
            isOneToOne: false
            referencedRelation: "ubigeo_provinces"
            referencedColumns: ["code", "department_code"]
          },
        ]
      }
    }
    Functions: {
      artisan_update_order_status: {
        Args: { _order_id: string; _status: string }
        Returns: undefined
      }
      claim_make_artisan_order_notices: {
        Args: { _order_id: string }
        Returns: {
          artisan_id: string
          artisan_name: string
          buyer_name: string
          confirmed_at: string
          created_at: string
          fulfillment_method: string
          id: string
          last_error: string | null
          order_id: string
          order_number: number
          pickup_at: string | null
          products: NonNullable<Json>
          sent_at: string | null
          ship_address: string | null
          ship_reference: string | null
          status: string
          subtotal: number
        }[]
        SetofOptions: {
          from: "*"
          to: "make_artisan_order_notices"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_make_delivery: {
        Args: { _event_key: string; _max_attempts?: number }
        Returns: {
          artisan_id: string | null
          attempts: number
          created_at: string
          event_key: string
          is_test: boolean
          last_error: string | null
          locked_until: string | null
          order_id: string | null
          payload: NonNullable<Json>
          sent_at: string | null
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "make_order_deliveries"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_make_purchase_confirmation: {
        Args: { _order_id: string }
        Returns: {
          buyer_id: string
          confirmed_at: string
          created_at: string
          id: string
          last_error: string | null
          order_id: string
          order_number: number
          products: NonNullable<Json>
          sent_at: string | null
          status: string
        }[]
        SetofOptions: {
          from: "*"
          to: "make_purchase_confirmations"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_stock_alerts: {
        Args: { _order_id?: string }
        Returns: {
          artisan_id: string
          created_at: string
          id: string
          last_error: string | null
          order_id: string
          product_id: string
          product_name: string
          sent_at: string | null
          status: string
          stock: number
        }[]
        SetofOptions: {
          from: "*"
          to: "stock_alert_deliveries"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_welcome_deliveries: {
        Args: { _limit?: number }
        Returns: {
          attempts: number
          claimed_at: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          last_error: string | null
          next_attempt_at: string
          sent_at: string | null
          status: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "welcome_deliveries"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      confirm_abandoned_cart_reminder: {
        Args: { _reserva_id: string; _usuario_id: string }
        Returns: {
          recordatorio_enviado_at: string
          usuario_id: string
        }[]
      }
      create_order: {
        Args: {
          _address_id: string
          _card_type?: string
          _payment_method: string
        }
        Returns: string
      }
      create_order_fulfillment: {
        Args: {
          _address_id: string
          _card_type: string
          _choices: Json
          _payment_method: string
        }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_order_artisan: { Args: { _order_id: string }; Returns: boolean }
      is_order_buyer: { Args: { _order_id: string }; Returns: boolean }
      is_public_media: { Args: { _name: string }; Returns: boolean }
      is_published_product: { Args: { _id: string }; Returns: boolean }
      make_abandoned_carts: {
        Args: { _inactive_hours?: number }
        Returns: {
          correo: string
          estado: string
          productos: Json
          ultima_actividad: string
          usuario_id: string
        }[]
      }
      make_abandoned_carts_pending: {
        Args: { _inactive_hours?: number }
        Returns: {
          carrito_id: string
          correo: string
          nombre: string
          productos: Json
          total: number
          ultima_actividad: string
        }[]
      }
      make_order_current_state: {
        Args: { _artisan_id: string; _order_id: string }
        Returns: {
          artesano_correo: string
          artesano_nombre: string
          estado: string
          fecha: string
          pedido_id: string
          sin_gestionar: boolean
        }[]
      }
      mark_abandoned_cart_reminder_sent: {
        Args: { _carrito_id: string; _ultima_actividad: string }
        Returns: {
          carrito_id: string
          recordatorio_enviado_at: string
        }[]
      }
      mark_order_paid: {
        Args: { _order_id: string; _payment_id: string; _provider: string }
        Returns: undefined
      }
      mark_pickup_alerts_read: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      pickup_alerts: {
        Args: Record<PropertyKey, never>
        Returns: {
          artisan_id: string
          created_at: string
          id: string
          message: string
          order_id: string
          seen: boolean
        }[]
      }
      quote_cart: {
        Args: { _address_id: string }
        Returns: {
          eta: string
          shipping: number
          subtotal: number
          total: number
          weight_kg: number
          zone: string
        }[]
      }
      quote_cart_fulfillment: {
        Args: { _address_id: string; _choices: Json }
        Returns: {
          eta: string
          shipping: number
          subtotal: number
          total: number
          weight_kg: number
          zone: string
        }[]
      }
      report_pickup_delay: {
        Args: { _note: string; _order_id: string }
        Returns: undefined
      }
      reserve_abandoned_cart_reminder: {
        Args: {
          _reserva_id: string
          _ultima_actividad: string
          _usuario_id: string
        }
        Returns: {
          reserva_id: string
          usuario_id: string
        }[]
      }
      review_artisan_workshop: {
        Args: { _approve: boolean; _artisan_id: string; _note?: string }
        Returns: undefined
      }
      set_default_address: { Args: { _address_id: string }; Returns: undefined }
      set_workshop_visibility: {
        Args: { _artisan_id: string; _hidden: boolean }
        Returns: undefined
      }
      shipping_zone_for: {
        Args: { _dest_province: string; _origin_province: string }
        Returns: string
      }
      validate_cart_fulfillments: {
        Args: { _address_id: string; _choices: Json }
        Returns: undefined
      }
      workshop_registration_complete: {
        Args: {
          _address: string
          _bio: string
          _department: string
          _district: string
          _email: string
          _full_name: string
          _name: string
          _phone: string
          _province: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "buyer" | "artisan" | "admin"
      order_status:
        | "pending"
        | "confirmed"
        | "preparing"
        | "shipped"
        | "completed"
        | "cancelled"
        | "paid"
        | "received"
        | "ready"
        | "in_transit"
        | "delivered"
      product_status: "draft" | "published"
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
      app_role: ["buyer", "artisan", "admin"],
      order_status: [
        "pending",
        "confirmed",
        "preparing",
        "shipped",
        "completed",
        "cancelled",
        "paid",
        "received",
        "ready",
        "in_transit",
        "delivered",
      ],
      product_status: ["draft", "published"],
    },
  },
} as const
