export type CreateEmailPayload = {
  to: string;
  subject: string;
  text: string;
};

export interface IEmailProviderPort {
  send(payload: CreateEmailPayload): Promise<void>;
}

export const EMAIL_PROVIDER_PORT = 'IEmailProviderPort';
