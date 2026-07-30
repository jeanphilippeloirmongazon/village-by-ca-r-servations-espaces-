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
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
  };
};
