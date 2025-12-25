// Shared TypeScript types and interfaces

export interface User {
  id: string;
  email: string;
  username: string;
  avatar?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Message {
  id: string;
  content: string;
  authorId: string;
  channelId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Channel {
  id: string;
  name: string;
  serverId: string;
  type: 'text';
  isPublic?: boolean;
  description?: string;
  voiceEnabled?: boolean;
  videoEnabled?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Server {
  id: string;
  name: string;
  ownerId: string;
  icon?: string;
  createdAt: Date;
  updatedAt: Date;
}
