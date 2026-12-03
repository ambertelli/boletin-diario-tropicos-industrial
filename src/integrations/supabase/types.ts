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
      boletins: {
        Row: {
          acidente: NonNullable<Json>
          created_at: string
          created_by: string | null
          data: string
          horario: string
          id: string
          lider: string
          observacoes: string
          ocorrencias: NonNullable<Json>
          paradas: NonNullable<Json>
          producao: NonNullable<Json>
          turma: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acidente?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          data: string
          horario: string
          id?: string
          lider?: string
          observacoes?: string
          ocorrencias?: NonNullable<Json>
          paradas?: NonNullable<Json>
          producao?: NonNullable<Json>
          turma: string
          updated_at?: string
        }
        Update: {
          acidente?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          data?: string
          horario?: string
          id?: string
          lider?: string
          observacoes?: string
          ocorrencias?: NonNullable<Json>
          paradas?: NonNullable<Json>
          producao?: NonNullable<Json>
          turma?: string
          updated_at?: string
        }
        Relationships: []
      }
      cadastros: {
        Row: {
          id: string
          nome: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          nome: string
          tipo: string
        }
        Update: {
          id?: string
          nome?: string
          tipo?: string
        }
        Relationships: []
      }
      funcionario_lancamentos: {
        Row: {
          boletim_id: string | null
          created_at: string
          data: string
          descricao: string
          dias: number
          funcionario_id: string
          id: string
          periodo: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          boletim_id?: string | null
          created_at?: string
          data: string
          descricao?: string
          dias?: number
          funcionario_id: string
          id?: string
          periodo?: string
          tipo?: string
        }
        Update: {
          boletim_id?: string | null
          created_at?: string
          data?: string
          descricao?: string
          dias?: number
          funcionario_id?: string
          id?: string
          periodo?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "funcionario_lancamentos_funcionario_id_fkey"
            columns: ["funcionario_id"]
            isOneToOne: false
            referencedRelation: "funcionarios"
            referencedColumns: ["id"]
          },
        ]
      }
      funcionarios: {
        Row: {
          created_at: string
          funcao: string
          id: string
          nome: string
          telefone: string
          turma: string
          vencimento_ferias: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          funcao?: string
          id?: string
          nome: string
          telefone?: string
          turma?: string
          vencimento_ferias?: string | null
        }
        Update: {
          created_at?: string
          funcao?: string
          id?: string
          nome?: string
          telefone?: string
          turma?: string
          vencimento_ferias?: string | null
        }
        Relationships: []
      }
      programacao_itens: {
        Row: {
          created_at: string
          created_by: string | null
          data: string
          formato: string
          id: string
          marca: string
          metros: string
          quantidade: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          data: string
          formato?: string
          id?: string
          marca: string
          metros?: string
          quantidade?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          data?: string
          formato?: string
          id?: string
          marca?: string
          metros?: string
          quantidade?: number
        }
        Relationships: []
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
          role: Database["public"]["Enums"]["app_role"]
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
      [_ in never]: never
    }
    Functions: {
      data_ocorrencia: {
        Args: { padrao: string; valor: string }
        Returns: string
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_lider: { Args: { _user_id: string }; Returns: boolean }
      normalizar_nome_funcionario: { Args: { valor: string }; Returns: string }
    }
    Enums: {
      app_role: "admin" | "lider"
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
      app_role: ["admin", "lider"],
    },
  },
} as const
