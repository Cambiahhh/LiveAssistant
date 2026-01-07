
export interface Comment {
  id: string;
  username: string;
  avatar: string;
  content: string;
  isGift?: boolean;
  giftName?: string;
  level?: number;
  color?: string;
  isStreamer?: boolean;
}

export interface StreamStats {
  viewers: number;
  likes: number;
  diamonds: number;
}

export interface TranscriptItem {
  timestamp: string;
  role: 'Streamer' | 'Audience' | 'System';
  username?: string;
  content: string;
}

export enum StreamStatus {
  IDLE = 'IDLE',
  LIVE = 'LIVE',
  REPORT = 'REPORT',
  ENDED = 'ENDED',
}

export enum Scenario {
  CHATTING = '闲聊互动',
  ECOMMERCE = '带货直播',
  TALENT = '才艺表演',
  GAMING = '游戏直播',
}
