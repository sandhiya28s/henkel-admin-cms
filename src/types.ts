export type Row = Record<string, any> & { id: string };
export type Page = { rows: Row[]; total: number };
export type FieldType = "text" | "email" | "number" | "date" | "password" | "color" | "select" | "multiselect" | "radio" | "checkbox" | "textarea" | "rich" | "file" | "matrix";
export interface Field {
  name: string; label: string; type?: FieldType; required?: boolean; full?: boolean; dir?: "rtl";
  options?: string[];
  from?: string;                 // "module.field" or "module.field?key=value" -> options loaded from another module
  rows?: [string, string][];     // matrix rows: [key, label]
}
export interface Column { key: string; label: string; type?: "text" | "image" | "bool" | "status" | "html" | "color"; get?: (r: Row) => any }
export interface Module {
  key: string; path: string; title: string; group: "master" | "components";
  columns: Column[]; fields: Field[];
  actions: ("view" | "edit" | "delete")[]; noCreate?: boolean; toggle?: boolean; single?: boolean; noStatus?: boolean;
  derive?: (r: Row) => Row;      // computed fields saved with the record
}
