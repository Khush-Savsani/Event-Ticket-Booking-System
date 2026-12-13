import { apiClient } from './api-client';
import type {
  ForgotPasswordPayload,
  LoginPayload,
  MessageResponse,
  RegisterPayload,
  ResendOtpPayload,
  ResetPasswordPayload,
  VerifyOtpPayload,
} from '../types';

export const authService = {
  async register(payload: RegisterPayload): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>('/auth/register', payload);
    return data;
  },

  async verifyOtp(payload: VerifyOtpPayload): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>('/auth/verify-otp', payload);
    return data;
  },

  async resendOtp(payload: ResendOtpPayload): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>('/auth/resend-otp', payload);
    return data;
  },

  async login(payload: LoginPayload): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>('/auth/login', payload);
    return data;
  },

  async refresh(): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>('/auth/refresh');
    return data;
  },

  async logout(): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>('/auth/logout');
    return data;
  },

  async forgotPassword(payload: ForgotPasswordPayload): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>('/auth/forgot-password', payload);
    return data;
  },

  async resetPassword(payload: ResetPasswordPayload): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>('/auth/reset-password', payload);
    return data;
  },
};
