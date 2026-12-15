export interface IRequestOtp {
  phone: string;
  countryCode?: string;
}

export interface IVerifyOtp extends IRequestOtp {
  otp: string;
  name?: string;
  keepSignedIn?: boolean;
}

export interface IAccessRequest {
  name: string;
  email: string;
  phone: string;
  countryCode?: string;
}

export interface IChangePassword {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
  keepSignedIn?: boolean;
}

export interface ILogin {
  email: string;
  password: string;
  keepSignedIn?: boolean;
}

export interface IResetPassword {
  token: string;
  password: string;
}
