'use client';

import { useState, useEffect, useRef, memo, useMemo } from 'react';
import { Plus, Send, MessageSquare, Sparkles } from 'lucide-react';
import dynamic from 'next/dynamic';
import { Chat, Message, ModelId, MODELS } from '@/lib/types';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Bundle Optimization: Load Markdown dynamically
const ReactMarkdown = dynamic(() => import('react-markdown'), { 
  loading: () => <p className="animate-pulse">Loading markdown...</p> 
});

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Optimization: Memoized Message Item
const MessageItem = memo(({ message }: { message: Message }) => (
  <div
    className={cn(
      'message-bubble',
      message.role === 'user' ? 'message-user' : 'message-assistant'
    )}
  >
    <div className="markdown">
      <ReactMarkdown>{message.content}</ReactMarkdown>
    </div>
  </div>
));
MessageItem.displayName = 'MessageItem';

// Optimization: Memoized Sidebar Item
const HistoryItem = memo(({ 
  chat, 
  isActive, 
  onClick 
}: { 
  chat: Chat, 
  isActive: boolean, 
  onClick: (id: string) => void 
}) => (
  <div
    className={cn('history-item', isActive && 'active')}
    onClick={() => onClick(chat.id)}
  >
    <div className="flex items-center gap-2">
      <MessageSquare size={14} />
      <span>{chat.title}</span>
    </div>
  </div>
));
HistoryItem.displayName = 'HistoryItem';

export default function Home() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedModel, setSelectedModel] = useState<ModelId>('gemini-3.1-flash-lite-preview');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Persistence logic (unchanged but essential)
  useEffect(() => {
    const saved = localStorage.getItem('llm-chats');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setChats(parsed);
        if (parsed.length > 0) setCurrentChatId(parsed[0].id);
      } catch (e) { console.error(e); }
    }
  }, []);

  useEffect(() => {
    if (chats.length > 0) localStorage.setItem('llm-chats', JSON.stringify(chats));
  }, [chats]);

  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  useEffect(() => { scrollToBottom(); }, [chats, currentChatId, isLoading]);

  const currentChat = useMemo(() => 
    chats.find((c) => c.id === currentChatId), 
  [chats, currentChatId]);

  const createNewChat = () => {
    const newChat: Chat = {
      id: crypto.randomUUID(),
      title: 'New Chat',
      modelId: selectedModel,
      messages: [],
      createdAt: Date.now(),
    };
    setChats(prev => [newChat, ...prev]);
    setCurrentChatId(newChat.id);
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    let activeChatId = currentChatId;
    let currentChats = [...chats];

    if (!activeChatId) {
      const newChat: Chat = {
        id: crypto.randomUUID(),
        title: input.slice(0, 30),
        modelId: selectedModel,
        messages: [],
        createdAt: Date.now(),
      };
      currentChats = [newChat, ...currentChats];
      activeChatId = newChat.id;
      setCurrentChatId(activeChatId);
    }

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: input,
      timestamp: Date.now(),
    };

    const chatIndex = currentChats.findIndex((c) => c.id === activeChatId);
    const chat = { ...currentChats[chatIndex] };
    
    if (chat.messages.length === 0) {
      chat.title = input.slice(0, 30) + (input.length > 30 ? '...' : '');
    }

    chat.messages = [...chat.messages, userMessage];
    currentChats[chatIndex] = chat;
    setChats(currentChats);
    setInput('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: chat.messages, modelId: chat.modelId }),
      });

      const data = await response.json();
      if (data.error) throw new Error(data.error);

      const assistantMessage: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: data.content,
        timestamp: Date.now(),
      };

      const finalChat = { ...chat, messages: [...chat.messages, assistantMessage] };
      const finalChats = [...currentChats];
      finalChats[chatIndex] = finalChat;
      setChats(finalChats);
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main>
      <div className="sidebar">
        <div className="sidebar-header">
          <button className="new-chat-btn" onClick={createNewChat}>
            <Plus size={18} /> New Chat
          </button>
        </div>
        
        <div className="chat-history">
          {chats.map((chat) => (
            <HistoryItem 
              key={chat.id} 
              chat={chat} 
              isActive={chat.id === currentChatId}
              onClick={setCurrentChatId}
            />
          ))}
        </div>

        <div className="model-selector">
          <div className="text-xs opacity-50 mb-2 px-1 flex items-center gap-1">
            <Sparkles size={10} />
            {currentChat ? `Model: ${currentChat.modelId}` : 'Select Model'}
          </div>
          <select 
            value={currentChat?.modelId || selectedModel} 
            onChange={(e) => {
              const newModel = e.target.value as ModelId;
              setSelectedModel(newModel);
              if (currentChat) {
                setChats(prev => prev.map(c => 
                  c.id === currentChatId ? { ...c, modelId: newModel } : c
                ));
              }
            }}
          >
            {MODELS.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="chat-container">
        <div className="messages-list">
          {!currentChat?.messages.length && (
            <div className="flex-1 flex flex-col items-center justify-center opacity-20">
              <Sparkles size={48} className="mb-4" />
              <h2 className="text-xl font-medium">How can I help you today?</h2>
            </div>
          )}
          
          {currentChat?.messages.map((m) => (
            <MessageItem key={m.id} message={m} />
          ))}
          
          {isLoading && (
            <div className="message-bubble message-assistant opacity-50">Thinking...</div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="input-area">
          <div className="input-wrapper">
            <textarea
              placeholder="Message Gemini..."
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
            />
            <button 
              className="send-button"
              disabled={!input.trim() || isLoading}
              onClick={handleSend}
            >
              <Send size={18} />
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
