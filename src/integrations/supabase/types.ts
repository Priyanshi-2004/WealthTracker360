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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      bank_accounts: {
        Row: {
          account_number: string | null
          account_type: string | null
          advisor_commission: number | null
          advisor_id: string | null
          advisor_notes: string | null
          balance: number
          bank_name: string
          created_at: string
          family_id: string | null
          id: string
          ifsc_code: string | null
          notes: string | null
          owner_id: string
          updated_at: string
        }
        Insert: {
          account_number?: string | null
          account_type?: string | null
          advisor_commission?: number | null
          advisor_id?: string | null
          advisor_notes?: string | null
          balance?: number
          bank_name: string
          created_at?: string
          family_id?: string | null
          id?: string
          ifsc_code?: string | null
          notes?: string | null
          owner_id: string
          updated_at?: string
        }
        Update: {
          account_number?: string | null
          account_type?: string | null
          advisor_commission?: number | null
          advisor_id?: string | null
          advisor_notes?: string | null
          balance?: number
          bank_name?: string
          created_at?: string
          family_id?: string | null
          id?: string
          ifsc_code?: string | null
          notes?: string | null
          owner_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_accounts_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_accounts_advisor_id_fkey"
            columns: ["advisor_id"]
            isOneToOne: false
            referencedRelation: "professional_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          created_at: string
          family_id: string | null
          file_path: string
          folder: string
          id: string
          mime_type: string | null
          name: string
          owner_id: string
          size_bytes: number | null
          tags: string[] | null
        }
        Insert: {
          created_at?: string
          family_id?: string | null
          file_path: string
          folder?: string
          id?: string
          mime_type?: string | null
          name: string
          owner_id: string
          size_bytes?: number | null
          tags?: string[] | null
        }
        Update: {
          created_at?: string
          family_id?: string | null
          file_path?: string
          folder?: string
          id?: string
          mime_type?: string | null
          name?: string
          owner_id?: string
          size_bytes?: number | null
          tags?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "documents_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          category: string
          created_at: string
          family_id: string | null
          id: string
          note: string | null
          owner_id: string
          spent_on: string
        }
        Insert: {
          amount: number
          category: string
          created_at?: string
          family_id?: string | null
          id?: string
          note?: string | null
          owner_id: string
          spent_on?: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          family_id?: string | null
          id?: string
          note?: string | null
          owner_id?: string
          spent_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      families: {
        Row: {
          created_at: string
          id: string
          name: string
          owner_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          owner_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      family_invites: {
        Row: {
          created_at: string
          email: string
          family_id: string
          id: string
          invited_by: string
          status: string
        }
        Insert: {
          created_at?: string
          email: string
          family_id: string
          id?: string
          invited_by: string
          status?: string
        }
        Update: {
          created_at?: string
          email?: string
          family_id?: string
          id?: string
          invited_by?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "family_invites_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      family_members: {
        Row: {
          aadhaar_number: string | null
          avatar_url: string | null
          created_at: string
          date_of_birth: string | null
          email: string | null
          family_id: string
          full_name: string
          id: string
          is_owner: boolean
          nominee_details: string | null
          occupation: string | null
          pan_number: string | null
          phone: string | null
          relationship: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          aadhaar_number?: string | null
          avatar_url?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          family_id: string
          full_name: string
          id?: string
          is_owner?: boolean
          nominee_details?: string | null
          occupation?: string | null
          pan_number?: string | null
          phone?: string | null
          relationship?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          aadhaar_number?: string | null
          avatar_url?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          family_id?: string
          full_name?: string
          id?: string
          is_owner?: boolean
          nominee_details?: string | null
          occupation?: string | null
          pan_number?: string | null
          phone?: string | null
          relationship?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "family_members_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      goals: {
        Row: {
          created_at: string
          current_amount: number
          family_id: string | null
          id: string
          name: string
          notes: string | null
          owner_id: string
          target_amount: number
          target_date: string | null
          type: Database["public"]["Enums"]["goal_type"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          current_amount?: number
          family_id?: string | null
          id?: string
          name: string
          notes?: string | null
          owner_id: string
          target_amount?: number
          target_date?: string | null
          type: Database["public"]["Enums"]["goal_type"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_amount?: number
          family_id?: string | null
          id?: string
          name?: string
          notes?: string | null
          owner_id?: string
          target_amount?: number
          target_date?: string | null
          type?: Database["public"]["Enums"]["goal_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "goals_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      insurance_policies: {
        Row: {
          advisor_commission: number | null
          advisor_id: string | null
          advisor_notes: string | null
          created_at: string
          family_id: string | null
          id: string
          maturity_date: string | null
          nominee: string | null
          notes: string | null
          owner_id: string
          policy_name: string
          policy_number: string | null
          premium: number
          premium_frequency: string | null
          provider: string | null
          renewal_date: string | null
          start_date: string | null
          sum_assured: number
          type: Database["public"]["Enums"]["insurance_type"]
          updated_at: string
        }
        Insert: {
          advisor_commission?: number | null
          advisor_id?: string | null
          advisor_notes?: string | null
          created_at?: string
          family_id?: string | null
          id?: string
          maturity_date?: string | null
          nominee?: string | null
          notes?: string | null
          owner_id: string
          policy_name: string
          policy_number?: string | null
          premium?: number
          premium_frequency?: string | null
          provider?: string | null
          renewal_date?: string | null
          start_date?: string | null
          sum_assured?: number
          type: Database["public"]["Enums"]["insurance_type"]
          updated_at?: string
        }
        Update: {
          advisor_commission?: number | null
          advisor_id?: string | null
          advisor_notes?: string | null
          created_at?: string
          family_id?: string | null
          id?: string
          maturity_date?: string | null
          nominee?: string | null
          notes?: string | null
          owner_id?: string
          policy_name?: string
          policy_number?: string | null
          premium?: number
          premium_frequency?: string | null
          provider?: string | null
          renewal_date?: string | null
          start_date?: string | null
          sum_assured?: number
          type?: Database["public"]["Enums"]["insurance_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "insurance_policies_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "insurance_policies_advisor_id_fkey"
            columns: ["advisor_id"]
            isOneToOne: false
            referencedRelation: "professional_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      investments: {
        Row: {
          advisor_commission: number | null
          advisor_id: string | null
          advisor_notes: string | null
          average_price: number | null
          created_at: string
          current_price: number | null
          current_value: number
          family_id: string | null
          folio_number: string | null
          id: string
          interest_rate: number | null
          invested_amount: number
          investment_date: string | null
          maturity_date: string | null
          name: string
          nominee: string | null
          notes: string | null
          owner_id: string
          provider: string | null
          quantity: number | null
          sip_amount: number | null
          type: Database["public"]["Enums"]["investment_type"]
          updated_at: string
        }
        Insert: {
          advisor_commission?: number | null
          advisor_id?: string | null
          advisor_notes?: string | null
          average_price?: number | null
          created_at?: string
          current_price?: number | null
          current_value?: number
          family_id?: string | null
          folio_number?: string | null
          id?: string
          interest_rate?: number | null
          invested_amount?: number
          investment_date?: string | null
          maturity_date?: string | null
          name: string
          nominee?: string | null
          notes?: string | null
          owner_id: string
          provider?: string | null
          quantity?: number | null
          sip_amount?: number | null
          type: Database["public"]["Enums"]["investment_type"]
          updated_at?: string
        }
        Update: {
          advisor_commission?: number | null
          advisor_id?: string | null
          advisor_notes?: string | null
          average_price?: number | null
          created_at?: string
          current_price?: number | null
          current_value?: number
          family_id?: string | null
          folio_number?: string | null
          id?: string
          interest_rate?: number | null
          invested_amount?: number
          investment_date?: string | null
          maturity_date?: string | null
          name?: string
          nominee?: string | null
          notes?: string | null
          owner_id?: string
          provider?: string | null
          quantity?: number | null
          sip_amount?: number | null
          type?: Database["public"]["Enums"]["investment_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "investments_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "investments_advisor_id_fkey"
            columns: ["advisor_id"]
            isOneToOne: false
            referencedRelation: "professional_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      loans: {
        Row: {
          advisor_commission: number | null
          advisor_id: string | null
          advisor_notes: string | null
          created_at: string
          emi: number
          family_id: string | null
          id: string
          interest_rate: number | null
          lender: string
          next_due_date: string | null
          notes: string | null
          outstanding: number
          owner_id: string
          principal: number
          start_date: string | null
          tenure_months: number | null
          type: Database["public"]["Enums"]["loan_type"]
          updated_at: string
        }
        Insert: {
          advisor_commission?: number | null
          advisor_id?: string | null
          advisor_notes?: string | null
          created_at?: string
          emi?: number
          family_id?: string | null
          id?: string
          interest_rate?: number | null
          lender: string
          next_due_date?: string | null
          notes?: string | null
          outstanding?: number
          owner_id: string
          principal?: number
          start_date?: string | null
          tenure_months?: number | null
          type: Database["public"]["Enums"]["loan_type"]
          updated_at?: string
        }
        Update: {
          advisor_commission?: number | null
          advisor_id?: string | null
          advisor_notes?: string | null
          created_at?: string
          emi?: number
          family_id?: string | null
          id?: string
          interest_rate?: number | null
          lender?: string
          next_due_date?: string | null
          notes?: string | null
          outstanding?: number
          owner_id?: string
          principal?: number
          start_date?: string | null
          tenure_months?: number | null
          type?: Database["public"]["Enums"]["loan_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "loans_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loans_advisor_id_fkey"
            columns: ["advisor_id"]
            isOneToOne: false
            referencedRelation: "professional_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      professional_contacts: {
        Row: {
          id: string
          user_id: string
          family_id: string | null
          name: string
          profession: string
          company_name: string | null
          phone: string | null
          email: string | null
          address: string | null
          registration_number: string | null
          notes: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          family_id?: string | null
          name: string
          profession: string
          company_name?: string | null
          phone?: string | null
          email?: string | null
          address?: string | null
          registration_number?: string | null
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          family_id?: string | null
          name?: string
          profession?: string
          company_name?: string | null
          phone?: string | null
          email?: string | null
          address?: string | null
          registration_number?: string | null
          notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "professional_contacts_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          kind: string
          link: string | null
          read_at: string | null
          title: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          link?: string | null
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          link?: string | null
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          account_type: Database["public"]["Enums"]["account_type"] | null
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string | null
          goals: string[]
          id: string
          onboarded: boolean
          phone: string | null
          updated_at: string
        }
        Insert: {
          account_type?: Database["public"]["Enums"]["account_type"] | null
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          goals?: string[]
          id: string
          onboarded?: boolean
          phone?: string | null
          updated_at?: string
        }
        Update: {
          account_type?: Database["public"]["Enums"]["account_type"] | null
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          goals?: string[]
          id?: string
          onboarded?: boolean
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      properties: {
        Row: {
          address: string | null
          advisor_commission: number | null
          advisor_id: string | null
          advisor_notes: string | null
          created_at: string
          current_value: number
          family_id: string | null
          id: string
          loan_id: string | null
          name: string
          notes: string | null
          owner_id: string
          ownership_percentage: number | null
          property_type: string | null
          purchase_value: number
          rental_income: number | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          advisor_commission?: number | null
          advisor_id?: string | null
          advisor_notes?: string | null
          created_at?: string
          current_value?: number
          family_id?: string | null
          id?: string
          loan_id?: string | null
          name: string
          notes?: string | null
          owner_id: string
          ownership_percentage?: number | null
          property_type?: string | null
          purchase_value?: number
          rental_income?: number | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          advisor_commission?: number | null
          advisor_id?: string | null
          advisor_notes?: string | null
          created_at?: string
          current_value?: number
          family_id?: string | null
          id?: string
          loan_id?: string | null
          name?: string
          notes?: string | null
          owner_id?: string
          ownership_percentage?: number | null
          property_type?: string | null
          purchase_value?: number
          rental_income?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "properties_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "properties_advisor_id_fkey"
            columns: ["advisor_id"]
            isOneToOne: false
            referencedRelation: "professional_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vehicles: {
        Row: {
          created_at: string
          current_value: number | null
          family_id: string | null
          id: string
          insurance_id: string | null
          name: string
          notes: string | null
          owner_id: string
          purchase_date: string | null
          purchase_value: number | null
          registration_number: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          current_value?: number | null
          family_id?: string | null
          id?: string
          insurance_id?: string | null
          name: string
          notes?: string | null
          owner_id: string
          purchase_date?: string | null
          purchase_value?: number | null
          registration_number?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_value?: number | null
          family_id?: string | null
          id?: string
          insurance_id?: string | null
          name?: string
          notes?: string | null
          owner_id?: string
          purchase_date?: string | null
          purchase_value?: number | null
          registration_number?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_family_member: {
        Args: { _family_id: string; _user_id: string }
        Returns: boolean
      }
    }
    Enums: {
      account_type: "individual" | "family"
      app_role: "admin" | "family_owner" | "family_member" | "individual"
      goal_type:
        | "emergency_fund"
        | "house"
        | "car"
        | "education"
        | "retirement"
        | "vacation"
        | "other"
      insurance_type: "life" | "health" | "vehicle" | "property" | "term"
      investment_type:
        | "mutual_fund"
        | "stock"
        | "fixed_deposit"
        | "ppf"
        | "nps"
        | "bond"
        | "gold"
        | "crypto"
        | "epf"
      loan_type: "home" | "personal" | "vehicle" | "education" | "business"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      account_type: ["individual", "family"],
      app_role: ["admin", "family_owner", "family_member", "individual"],
      goal_type: [
        "emergency_fund",
        "house",
        "car",
        "education",
        "retirement",
        "vacation",
        "other",
      ],
      insurance_type: ["life", "health", "vehicle", "property", "term"],
      investment_type: [
        "mutual_fund",
        "stock",
        "fixed_deposit",
        "ppf",
        "nps",
        "bond",
        "gold",
        "crypto",
        "epf",
      ],
      loan_type: ["home", "personal", "vehicle", "education", "business"],
    },
  },
} as const
