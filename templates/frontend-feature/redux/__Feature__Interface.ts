export interface I__Feature__ {
  _id: string;
  name: string;
  description?: string;
  createdAt?: string;
}

export interface ICreate__Feature__ {
  name: string;
  description?: string;
}

export interface IList__Feature__Query {
  page: number;
  limit: number;
  search?: string;
}
