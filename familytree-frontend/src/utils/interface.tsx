export interface OptionI {
  label: string;
  value: string;
}

export interface ValidationObj {
  type: "required" | "maxLength" | "minLength" | "pattern" | "custom";
  value?: number | RegExp;
  message: string;
  validate?: (value: any, data?: any) => boolean;
}

/** Field name -> list of rules */
export type ValidationSet = Record<string, ValidationObj[]>;

export interface ColumnI {
  key: string;
  label: string;
  render?: (row: any) => React.ReactNode;
  className?: string;
}

export interface PageMetaI {
  currentPage: number;
  recordsPerPage: number;
  totalRecords: number;
  totalPages: number;
}
