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

export type InvoiceRow = {
  id: string;
  organization_id: string;
  document_id: string | null;
  fiscal_year_id: string;
  supplier_name: string;
  supplier_id: string | null;
  invoice_number: string | null;
  document_date: string | null;
  invoice_date: string | null;
  accounting_month: string | null;
  description: string | null;
  amount_ht: number;
  vat_amount: number;
  amount_ttc: number;
  vat_rate: number | null;
  currency: string;
  document_type: string | null;
  purchase_order_number: string | null;
  period_covered: string | null;
  status: string;
  confidence_score: number | null;
  amounts_consistent: boolean;
  comment: string | null;
  created_at: string;
  updated_at: string;
};

export type InvoiceAllocationRow = {
  id: string;
  invoice_id: string;
  category_id: string;
  amount_ht: number;
  vat_amount: number;
  confidence_score: number | null;
  suggested_by: string | null;
  comment: string | null;
  created_at: string;
};

export type DocumentRow = {
  id: string;
  organization_id: string;
  file_name: string;
  storage_path: string;
  file_hash: string;
  file_size_bytes: number | null;
  status: string;
  ocr_used: boolean;
  raw_text: string | null;
  uploaded_by: string | null;
  uploaded_at: string;
  processed_at: string | null;
  error_message: string | null;
  duplicate_of_document_id: string | null;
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
      invoices: {
        Row: InvoiceRow;
        Insert: Partial<InvoiceRow> &
          Pick<InvoiceRow, "organization_id" | "fiscal_year_id" | "supplier_name" | "amount_ht" | "vat_amount" | "amount_ttc">;
        Update: Partial<InvoiceRow>;
        Relationships: [];
      };
      invoice_allocations: {
        Row: InvoiceAllocationRow;
        Insert: Partial<InvoiceAllocationRow> &
          Pick<InvoiceAllocationRow, "invoice_id" | "category_id" | "amount_ht">;
        Update: Partial<InvoiceAllocationRow>;
        Relationships: [
          {
            foreignKeyName: "invoice_allocations_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["id"];
          },
        ];
      };
      documents: {
        Row: DocumentRow;
        Insert: Partial<DocumentRow> &
          Pick<DocumentRow, "organization_id" | "file_name" | "storage_path" | "file_hash">;
        Update: Partial<DocumentRow>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
  };
};
