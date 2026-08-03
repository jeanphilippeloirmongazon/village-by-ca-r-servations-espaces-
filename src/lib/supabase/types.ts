export type Space = {
  id: string;
  slug: string;
  name: string;
  capacity_min: number;
  capacity_max: number;
  equipment: string | null;
  description: string;
  sort_order: number;
  created_at: string;
};

export type Reservation = {
  id: string;
  space_id: string;
  title: string;
  reserved_by: string;
  reserved_by_email: string | null;
  start_time: string;
  end_time: string;
  created_at: string;
};

export type FiscalYear = {
  id: string;
  organization_id: string;
  year: number;
  starts_on: string;
  ends_on: string;
  created_at: string;
};

export type BudgetCategoryRow = {
  id: string;
  organization_id: string;
  code: string;
  name: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
};

export type BudgetRow = {
  id: string;
  category_id: string;
  fiscal_year_id: string;
  annual_amount_ht: number;
  monthly_amount_ht: number | null;
  created_at: string;
  updated_at: string;
};

export type Database = {
  public: {
    Tables: {
      spaces: {
        Row: Space;
        Insert: Partial<Space> & Pick<Space, "slug" | "name" | "capacity_max" | "description">;
        Update: Partial<Space>;
        Relationships: [];
      };
      reservations: {
        Row: Reservation;
        Insert: Partial<Reservation> &
          Pick<Reservation, "space_id" | "title" | "reserved_by" | "start_time" | "end_time">;
        Update: Partial<Reservation>;
        Relationships: [
          {
            foreignKeyName: "reservations_space_id_fkey";
            columns: ["space_id"];
            isOneToOne: false;
            referencedRelation: "spaces";
            referencedColumns: ["id"];
          },
        ];
      };
      fiscal_years: {
        Row: FiscalYear;
        Insert: Partial<FiscalYear> & Pick<FiscalYear, "organization_id" | "year" | "starts_on" | "ends_on">;
        Update: Partial<FiscalYear>;
        Relationships: [];
      };
      budget_categories: {
        Row: BudgetCategoryRow;
        Insert: Partial<BudgetCategoryRow> & Pick<BudgetCategoryRow, "organization_id" | "code" | "name">;
        Update: Partial<BudgetCategoryRow>;
        Relationships: [];
      };
      budgets: {
        Row: BudgetRow;
        Insert: Partial<BudgetRow> & Pick<BudgetRow, "category_id" | "fiscal_year_id">;
        Update: Partial<BudgetRow>;
        Relationships: [
          {
            foreignKeyName: "budgets_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "budget_categories";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
  };
};
