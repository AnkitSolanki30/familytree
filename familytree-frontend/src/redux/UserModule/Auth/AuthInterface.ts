export interface IRequestOtp {
  phone: string;
  countryCode?: string;
}

export interface IVerifyOtp extends IRequestOtp {
  otp: string;
  name?: string;
  keepSignedIn?: boolean;
}

export interface IRegister {
  name: string;
  email: string;
  password: string;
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
