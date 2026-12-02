export interface ICreateOtpPort {
  generateSixDigitsOtp(): number;
}

export const CREATE_OTP_PORT = 'ICreateOtpPort';
