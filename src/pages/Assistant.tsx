import React, { useState, useRef, useEffect } from 'react';
import { useData } from '../contexts/DataContext';
import { useAuth } from '../contexts/AuthContext';
import { askAssistant } from '../services/geminiService';
import ReactMarkdown from 'react-markdown';
import { quickPrompts, initialGreeting } from '../prompts';
import { Mic, Image as ImageIcon, X, Loader2, Send } from 'lucide-react';

interface Message {
  id: string;
  role: 'user' | 'model';
  content: string;
  attachments?: { data: string; mimeType: string }[];
}

let globalChatHistory: Message[] = [
  {
    id: 'welcome',
    role: 'model',
    content: initialGreeting
  }
];

export const Assistant: React.FC = () => {
  const { accounts, categories, transactions, goals, obligations, budgets } = useData();
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>(globalChatHistory);

  useEffect(() => {
    globalChatHistory = messages;
  }, [messages]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [attachments, setAttachments] = useState<{ file: File; data: string; mimeType: string }[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    Array.from(files).forEach(file => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64Data = event.target?.result?.toString().split(',')[1];
        if (base64Data) {
          setAttachments(prev => [...prev, { file, data: base64Data, mimeType: file.type }]);
        }
      };
      reader.readAsDataURL(file);
    });
    
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const executeSend = async (textInput: string, currentAttachments: { data: string; mimeType: string }[]) => {
    if ((!textInput.trim() && currentAttachments.length === 0) || loading || !user) return;
    
    const userMessage: Message = { 
      id: Date.now().toString(), 
      role: 'user', 
      content: textInput || "Голосовое сообщение. Пожалуйста, проанализируй его и выполни запрос.",
      attachments: currentAttachments
    };
    
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setAttachments([]);
    setLoading(true);

    try {
      const context = { accounts, categories, transactions, goals, obligations, budgets };
      
      // Format history for Gemini
      const history = messages.slice(1).map(msg => {
        const parts: any[] = [{ text: msg.content }];
        if (msg.attachments && msg.attachments.length > 0) {
          msg.attachments.forEach(att => {
            parts.push({
              inlineData: {
                data: att.data,
                mimeType: att.mimeType
              }
            });
          });
        }
        return {
          role: msg.role === 'user' ? 'user' : 'model',
          parts
        };
      }) as any[];

      const responseText = await askAssistant(
        textInput || "Голосовое сообщение. Пожалуйста, проанализируй его и выполни запрос.", 
        context, 
        user.uid, 
        history,
        currentAttachments
      );
      
      const modelMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        content: responseText || "Извините, я не смог обработать этот запрос."
      };
      setMessages(prev => [...prev, modelMessage]);
    } catch (error) {
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'model',
        content: "Извините, произошла ошибка при обработке вашего запроса."
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const handleSend = () => {
    executeSend(input, attachments.map(a => ({ data: a.data, mimeType: a.mimeType })));
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onload = (event) => {
          const base64Data = event.target?.result?.toString().split(',')[1];
          if (base64Data) {
            const newAtt = { data: base64Data, mimeType: 'audio/webm' };
            // Auto-send the voice message
            executeSend('', [newAtt]);
          }
        };
        reader.readAsDataURL(audioBlob);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      console.error("Error accessing microphone:", err);
      alert("Не удалось получить доступ к микрофону.");
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="space-y-4 md:space-y-6 flex-1 flex flex-col min-h-0">
      <header className="shrink-0">
        <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-zinc-900">ИИ-ассистент</h1>
        <p className="text-zinc-500 mt-1 text-sm md:text-base">Ваш личный финансовый консультант</p>
      </header>
      <div className="bg-white rounded-2xl shadow-sm border border-zinc-100 p-4 md:p-6 flex-1 flex flex-col min-h-0 overflow-hidden">
        <div className="flex-1 overflow-y-auto mb-4 space-y-4 pr-2">
          {messages.map((msg) => (
            <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`p-4 rounded-2xl max-w-[80%] ${
                msg.role === 'user' 
                  ? 'bg-zinc-900 text-white rounded-br-sm' 
                  : 'bg-zinc-50 border border-zinc-100 text-zinc-900 rounded-bl-sm'
              }`}>
                {msg.attachments && msg.attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-2">
                    {msg.attachments.map((att, i) => (
                      <div key={i} className="bg-white/20 rounded p-2 text-xs flex items-center gap-1">
                        {att.mimeType.startsWith('image/') ? <ImageIcon className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                        <span>Вложение {i + 1}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="prose prose-sm max-w-none dark:prose-invert">
                  <ReactMarkdown>{msg.content}</ReactMarkdown>
                </div>
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="bg-zinc-50 border border-zinc-100 p-4 rounded-2xl rounded-bl-sm">
                <div className="flex space-x-2 items-center h-6">
                  <div className="w-2 h-2 bg-zinc-400 rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-zinc-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                  <div className="w-2 h-2 bg-zinc-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
        
        {/* Quick Prompts */}
        <div className="flex gap-2 overflow-x-auto pb-4 scrollbar-hide shrink-0">
          {quickPrompts.map((prompt, i) => (
            <button 
              key={i}
              onClick={() => setInput(prompt)}
              className="whitespace-nowrap px-4 py-2 bg-zinc-50 border border-zinc-200 text-zinc-600 rounded-full text-sm hover:bg-zinc-100 transition-colors"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Attachments Preview */}
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-3 shrink-0">
            {attachments.map((att, index) => (
              <div key={index} className="relative bg-zinc-100 rounded-lg p-2 flex items-center gap-2 pr-8">
                {att.mimeType.startsWith('image/') ? (
                  <img src={`data:${att.mimeType};base64,${att.data}`} alt="preview" className="w-8 h-8 object-cover rounded" />
                ) : (
                  <div className="w-8 h-8 bg-zinc-200 rounded flex items-center justify-center">
                    <Mic className="w-4 h-4 text-zinc-500" />
                  </div>
                )}
                <span className="text-xs text-zinc-600 truncate max-w-[100px]">{att.file.name}</span>
                <button 
                  onClick={() => removeAttachment(index)}
                  className="absolute right-1 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-zinc-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-end gap-2 shrink-0">
          <input 
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            className="hidden"
            accept="image/*,application/pdf"
            multiple
          />
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="p-3 text-zinc-400 hover:text-zinc-600 hover:bg-zinc-50 rounded-xl transition-colors shrink-0"
            title="Прикрепить изображение"
          >
            <ImageIcon className="w-5 h-5" />
          </button>
          <button 
            onClick={isRecording ? stopRecording : startRecording}
            className={`p-3 rounded-xl transition-colors shrink-0 ${
              isRecording 
                ? 'bg-red-100 text-red-600 hover:bg-red-200 animate-pulse' 
                : 'text-zinc-400 hover:text-zinc-600 hover:bg-zinc-50'
            }`}
            title={isRecording ? "Остановить запись" : "Записать голосовое сообщение"}
          >
            <Mic className="w-5 h-5" />
          </button>
          <textarea 
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Спросите о вашем бюджете, целях или сценариях 'что если'..." 
            className="flex-1 bg-zinc-50 border border-zinc-200 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-zinc-900 resize-none max-h-32 min-h-[48px]"
            disabled={loading}
            rows={1}
          />
          <button 
            onClick={handleSend}
            disabled={loading || (!input.trim() && attachments.length === 0)}
            className="bg-zinc-900 text-white p-3 rounded-xl font-medium hover:bg-zinc-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
          </button>
        </div>
      </div>
    </div>
  );
};

