export interface IOtpStorePort {
  save(email: string, otp: number): Promise<void>;

  getOrThrows(email: string): Promise<number>;

  delete(email: string): Promise<void>;
}

export const OTP_STORE_PORT = 'IOtpStorePort';
