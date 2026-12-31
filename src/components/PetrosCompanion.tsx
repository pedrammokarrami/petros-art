import React, { useState } from 'react';
import { Compass, Film, Headphones, MessageCircle, Sparkles, Tv } from 'lucide-react';
import { WorkItem } from '../utils/petrosAiSearch';
import { CompanionMode, CompanionReply, companionReply } from '../utils/artConnections';

const MODES: { id: CompanionMode; label: string; hint: string }[] = [
  { id: 'ask', label: 'Ask', hint: 'Ask anything about this work.' },
  { id: 'discover', label: 'Discover', hint: 'Say a mood, a time you have, or a taste.' },
  { id: 'companion', label: 'Companion', hint: 'Ask about the moment that is playing now.' },
];

export function PetrosCompanion({
  work,
  positionSec,
  onOpen,
}: {
  work: WorkItem;
  positionSec: number;
  onOpen: (work: WorkItem) => void;
}) {
  const [mode, setMode] = useState<CompanionMode>('ask');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<CompanionReply>({ text: '', works: [] });

  const active = MODES.find((one) => one.id === mode) || MODES[0];

  const submit = async () => {
    const said = text.trim();
    if (!said || busy) return;
    setBusy(true);
    setReply({ text: '', works: [] });
    const answer = await companionReply(work, mode, said, positionSec);
    setReply(answer);
    setBusy(false);
  };

  return (
    <section className="gd-ask mt-4" aria-label="Petros AI companion">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-semibold text-white flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#ebae67]" />
          Petros AI companion
        </span>
        <div className="flex gap-1.5">
          {MODES.map((one) => (
            <button
              key={one.id}
              type="button"
              className={`ar-chip ${mode === one.id ? 'is-on' : ''}`}
              onClick={() => {
                setMode(one.id);
                setReply({ text: '', works: [] });
              }}
              aria-pressed={mode === one.id}
            >
              {one.id === 'ask' ? <MessageCircle className="w-3 h-3" /> : null}
              {one.id === 'discover' ? <Compass className="w-3 h-3" /> : null}
              {one.id === 'companion' ? <Sparkles className="w-3 h-3" /> : null}
              {one.label}
            </button>
          ))}
        </div>
      </div>

      <p className="text-[10.5px] text-[#8e99a8] mt-2">{active.hint}</p>

      <form
        className="gd-ask-row mt-2"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <input
          type="text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={mode === 'discover' ? 'A slow evening, one hour, something warm…' : `Ask about ${work.title}…`}
          className="gd-ask-input"
          aria-label={`Petros AI ${active.label}`}
          autoComplete="off"
          enterKeyHint="send"
        />
        <button type="submit" className="gd-ask-go" disabled={busy}>
          {busy ? '…' : active.label}
        </button>
      </form>

      {busy ? (
        <p className="gd-notice flex items-center gap-2">
          <span className="gd-spin" aria-hidden="true" />
          Petros AI is thinking…
        </p>
      ) : null}

      {reply.text ? <p className="gd-ask-answer whitespace-pre-wrap">{reply.text}</p> : null}

      {reply.works.length ? (
        <div className="flex flex-col gap-2 mt-2">
          {reply.works.map((one) => {
            const Icon = one.kind === 'audio' ? Headphones : one.typeLabel === 'Series' ? Tv : Film;
            return (
              <button
                key={one.id}
                type="button"
                className="ac-row"
                onClick={() => onOpen(one)}
                aria-label={one.title}
              >
                <span
                  className="ac-cover"
                  style={{
                    background: `radial-gradient(circle at 30% 22%, hsla(${one.hue} 70% 62% / 0.55), rgba(10, 14, 20, 0.95) 72%)`,
                  }}
                >
                  <Icon className="w-4 h-4 text-white/85" />
                </span>
                <span className="min-w-0 flex-1 text-left">
                  <span className="block text-[13.5px] font-semibold text-white truncate" dir="auto">
                    {one.title}
                  </span>
                  <span className="block text-[11px] text-[#9aa4b2] truncate">
                    {one.typeLabel}
                    {one.year ? ` · ${one.year}` : ''}
                  </span>
                  {one.reason ? (
                    <span className="block text-[11px] text-[#c9b18a] line-clamp-2">{one.reason}</span>
                  ) : null}
                </span>
                <span className="ac-go" aria-hidden="true">
                  ›
                </span>
              </button>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
