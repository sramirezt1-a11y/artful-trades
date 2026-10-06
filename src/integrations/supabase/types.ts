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
      artisan_workshops: {
        Row: {
          address_line: string | null
          address_number: string | null
          bio: string
          created_at: string
          department_code: string | null
          district_code: string | null
          facebook_url: string | null
          id: string
          inspiration: string | null
          instagram_url: string | null
          postal_code: string | null
          province_code: string | null
          reference: string | null
          story: string | null
          team: string | null
          tiktok_url: string | null
          user_id: string
          verification_status: string
          video_url: string | null
          work_meaning: string | null
          workshop_name: string
          years_experience: number | null
        }
        Insert: {
          address_line?: string | null
          address_number?: string | null
          bio: string
          created_at?: string
          department_code?: string | null
          district_code?: string | null
          facebook_url?: string | null
          id?: string
          inspiration?: string | null
          instagram_url?: string | null
          postal_code?: string | null
          province_code?: string | null
          reference?: string | null
          story?: string | null
          team?: string | null
          tiktok_url?: string | null
          user_id: string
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
          created_at?: string
          department_code?: string | null
          district_code?: string | null
          facebook_url?: string | null
          id?: string
          inspiration?: string | null
          instagram_url?: string | null
          postal_code?: string | null
          province_code?: string | null
          reference?: string | null
          story?: string | null
          team?: string | null
          tiktok_url?: string | null
          user_id?: string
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
      categories: {
        Row: {
          id: number
          name: string
          slug: string
          sort_order: number
        }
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
      order_items: {
        Row: {
          artisan_id: string
          created_at: string
          id: string
          order_id: string
          product_id: string | null
          product_name: string
          quantity: number
          unit_price: number
        }
        Insert: {
          artisan_id: string
          created_at?: string
          id?: string
          order_id: string
          product_id?: string | null
          product_name: string
          quantity: number
          unit_price: number
        }
        Update: {
          artisan_id?: string
          created_at?: string
          id?: string
          order_id?: string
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
      orders: {
        Row: {
          buyer_id: string
          created_at: string
          delivery_department_code: string | null
          delivery_district_code: string | null
          delivery_province_code: string | null
          id: string
          order_number: number
          status: Database["public"]["Enums"]["order_status"]
          updated_at: string
        }
        Insert: {
          buyer_id: string
          created_at?: string
          delivery_department_code?: string | null
          delivery_district_code?: string | null
          delivery_province_code?: string | null
          id?: string
          order_number?: never
          status?: Database["public"]["Enums"]["order_status"]
          updated_at?: string
        }
        Update: {
          buyer_id?: string
          created_at?: string
          delivery_department_code?: string | null
          delivery_district_code?: string | null
          delivery_province_code?: string | null
          id?: string
          order_number?: never
          status?: Database["public"]["Enums"]["order_status"]
          updated_at?: string
        }
        Relationships: [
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
      subcategories: {
        Row: {
          category_id: number
          id: number
          name: string
          sort_order: number
        }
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
    }
    Views: {
      public_artisans: {
        Row: {
          artisan_id: string | null
          artisan_name: string | null
          avatar_path: string | null
          bio: string | null
          department_code: string | null
          department_name: string | null
          district_code: string | null
          district_name: string | null
          facebook_url: string | null
          inspiration: string | null
          instagram_url: string | null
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
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_order_artisan: { Args: { _order_id: string }; Returns: boolean }
      is_order_buyer: { Args: { _order_id: string }; Returns: boolean }
      set_default_address: { Args: { _address_id: string }; Returns: undefined }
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
      ],
      product_status: ["draft", "published"],
    },
  },
} as const
