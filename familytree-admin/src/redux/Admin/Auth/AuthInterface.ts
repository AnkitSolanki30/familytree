export interface ILogin {
  email: string;
  password: string;
  keepSignedIn?: boolean;
}

export interface IAdmin {
  _id: string;
  name: string;
  email: string;
  userType: "ADMIN";
  adminRole: "super_admin" | "support";
  mustChangePassword?: boolean;
}
