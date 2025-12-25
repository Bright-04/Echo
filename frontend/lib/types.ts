// Shared TypeScript types for API responses

export interface User {
  id: string;
  email: string;
  name?: string;
  avatarUrl?: string;
  createdAt: string;
}

export interface Server {
  id: string;
  name: string;
  description?: string;
  iconUrl?: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Channel {
  id: string;
  name: string;
  description?: string;
  serverId: string;
  // Channels are text by default; voice/video are feature flags
  type?: string;
  isPublic?: boolean;
  voiceEnabled?: boolean;
  videoEnabled?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface Message {
  id: string;
  content: string;
  channelId: string;
  userId: string;
  createdAt: string;
  user?: User;
}

export interface ServerInvite {
  id: string;
  serverId: string;
  code: string;
  createdById: string;
  expiresAt?: string;
  maxUses?: number;
  usesCount: number;
  createdAt: string;
  server?: {
    id: string;
    name: string;
  };
  createdBy?: {
    id: string;
    name?: string;
  };
}

export interface ServerMember {
  id: string;
  userId: string;
  serverId: string;
  role: 'OWNER' | 'ADMIN' | 'MEMBER';
  joinedAt: string;
  server?: Server;
  user?: User;
}

export interface ApiError {
  message: string;
  statusCode: number;
  error?: string;
}
