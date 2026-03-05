export type ModelId = 'gemini-3.1-flash-lite-preview' | 'gemini-3.1-pro-preview';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

export interface Chat {
  id: string;
  title: string;
  modelId: ModelId;
  messages: Message[];
  createdAt: number;
}

export const MODELS: { id: ModelId; name: string; description: string }[] = [
  {
    id: 'gemini-3.1-flash-lite-preview',
    name: 'Gemini 3.1 Flash Lite Preview',
    description: 'Fast and efficient for most tasks.',
  },
  {
    id: 'gemini-3.1-pro-preview',
    name: 'Gemini 3.1 Pro Preview',
    description: 'Most capable model for complex reasoning.',
  },
];
