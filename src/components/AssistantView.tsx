import { Bot, Loader2, Send, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { askQualityAssistant } from '../services/aiService';
import type { ChatMessage, InspectionRecord } from '../types';
import { AiModeBadge, StatusBadge } from './StatusBadge';

const QUICK_PROMPTS = [
  'Why did this product fail inspection?',
  'Which parameters are outside tolerance?',
  'What could cause this deviation?',
  'What additional inspection is recommended?',
  'Summarize in simple language',
  'What corrective actions should be considered?',
];

export function AssistantView({
  records,
  messages,
  onMessagesChange,
  initialContextId,
}: {
  records: InspectionRecord[];
  messages: ChatMessage[];
  onMessagesChange: (next: ChatMessage[]) => void;
  initialContextId?: string;
}) {
  const [contextId, setContextId] = useState<string>(initialContextId ?? 'plant-summary');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialContextId) setContextId(initialContextId);
  }, [initialContextId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const selectedRecord =
    contextId === 'plant-summary'
      ? null
      : records.find((r) => r.id === contextId) ?? null;

  const sendQuestion = async (rawQuestion: string) => {
    const q = rawQuestion.trim();
    if (!q || loading) return;

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-u`,
      role: 'user',
      content: q,
      timestamp: new Date().toISOString(),
      contextId,
    };

    const nextWithUser = [...messages, userMsg];
    onMessagesChange(nextWithUser);
    setInput('');
    setLoading(true);

    const response = await askQualityAssistant({
      question: q,
      selectedRecord,
      allRecords: records,
      history: nextWithUser,
    });

    const assistantMsg: ChatMessage = {
      id: `msg-${Date.now()}-a`,
      role: 'assistant',
      content: response.answer,
      timestamp: new Date().toISOString(),
      contextId,
      mode: response.mode,
      model: response.model,
      fallbackReason: response.fallbackReason,
    };

    onMessagesChange([...nextWithUser, assistantMsg]);
    setLoading(false);
  };

  return (
    <div className="flex h-[calc(100vh-8rem)] min-h-[540px] flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            GenAI Quality Assistant
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Ask grounded questions citing exact deterministic measurements and tolerance limits.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <span className="whitespace-nowrap">Context:</span>
            <select
              value={contextId}
              onChange={(e) => setContextId(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
            >
              <option value="plant-summary">Overall Plant Summary ({records.length} batches)</option>
              {records.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.batchNumber} — {r.productName} [{r.overallStatus}]
                </option>
              ))}
            </select>
          </label>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => onMessagesChange([])}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
              aria-label="Clear chat history"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Selected Record Strip */}
      {selectedRecord && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-mono font-semibold text-slate-900">{selectedRecord.batchNumber}</span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span className="font-medium text-slate-700">{selectedRecord.productName}</span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span className="font-mono text-slate-500">{selectedRecord.inspectionDate}</span>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={selectedRecord.overallStatus} compact />
            <StatusBadge status={selectedRecord.approvalStatus} compact />
          </div>
        </div>
      )}

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={loading}
            onClick={() => void sendQuestion(prompt)}
            className="whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-blue-400 hover:bg-blue-50/50 hover:text-blue-700 disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Chat Transcript */}
      <div className="flex flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Bot className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-sm font-semibold text-slate-900">
                Ready to inspect {selectedRecord ? selectedRecord.batchNumber : 'plant-wide records'}
              </h2>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                Click any quick-prompt button above or ask a specific question about tolerance breaches, root causes, missing data, or recommended corrective actions.
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-2xl rounded-xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[#0F172A] text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-800'
                  }`}
                >
                  {msg.role === 'assistant' && msg.mode && (
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <AiModeBadge mode={msg.mode} />
                      <span className="font-mono text-[10px] text-slate-500">
                        {msg.contextId === 'plant-summary'
                          ? 'Plant Summary'
                          : records.find((r) => r.id === msg.contextId)?.batchNumber ?? msg.contextId}
                      </span>
                    </div>
                  )}
                  <div className="whitespace-pre-wrap">{msg.content}</div>
                  {msg.fallbackReason && (
                    <p className="mt-2 border-t border-slate-200 pt-1.5 text-[11px] text-slate-500">
                      Fallback note: {msg.fallbackReason}
                    </p>
                  )}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                Analyzing verified inspection data...
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion(input);
          }}
          className="flex items-center gap-2 border-t border-slate-200 bg-slate-50 p-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Ask about ${selectedRecord ? selectedRecord.batchNumber : 'plant compliance'}...`}
            aria-label="Ask quality assistant a question"
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
