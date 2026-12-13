import { apiClient } from './api-client';
import type {
  ChangePasswordPayload,
  MessageResponse,
  UpdateProfilePayload,
  UpdateProfileResponse,
  UserProfile,
} from '../types';

export const usersService = {
  async getMe(): Promise<UserProfile> {
    const { data } = await apiClient.get<UserProfile>('/users/me');
    return data;
  },

  async updateProfile(payload: UpdateProfilePayload): Promise<UpdateProfileResponse> {
    const { data } = await apiClient.patch<UpdateProfileResponse>('/users/me', payload);
    return data;
  },

  async changePassword(payload: ChangePasswordPayload): Promise<MessageResponse> {
    const { data } = await apiClient.patch<MessageResponse>('/users/me/password', payload);
    return data;
  },
};
