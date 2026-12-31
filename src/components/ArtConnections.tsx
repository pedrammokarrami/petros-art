import React, { useEffect, useState } from 'react';
import { BookOpen, Film, Headphones, Link2, Music2, Tv, Users } from 'lucide-react';
import { WorkItem } from '../utils/petrosAiSearch';
import { Connections, connectionsFor } from '../utils/artConnections';

function WorkRow({ work, onOpen }: { work: WorkItem; onOpen: (work: WorkItem) => void }) {
  const Icon = work.kind === 'audio' ? Headphones : work.typeLabel === 'Series' ? Tv : Film;
  return (
    <button type="button" className="ac-row" onClick={() => onOpen(work)} aria-label={work.title}>
      <span
        className="ac-cover"
        style={{
          background: `radial-gradient(circle at 30% 22%, hsla(${work.hue} 70% 62% / 0.55), rgba(10, 14, 20, 0.95) 72%)`,
        }}
      >
        <Icon className="w-4 h-4 text-white/85" />
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block text-[13.5px] font-semibold text-white truncate" dir="auto">
          {work.title}
        </span>
        <span className="block text-[11px] text-[#9aa4b2] truncate">
          {work.typeLabel}
          {work.year ? ` · ${work.year}` : ''}
        </span>
        {work.reason ? <span className="block text-[11px] text-[#c9b18a] line-clamp-2">{work.reason}</span> : null}
      </span>
      <span className="ac-go" aria-hidden="true">
        ›
      </span>
    </button>
  );
}

export function ArtConnections({
  work,
  onOpen,
  onRelated,
}: {
  work: WorkItem;
  onOpen: (work: WorkItem) => void;
  onRelated: (query: string) => void;
}) {
  const [data, setData] = useState<Connections | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setData(null);
    void connectionsFor(work).then((found) => {
      if (!alive) return;
      setData(found);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [work]);

  const hasAny =
    data && (data.people.length || data.music.length || data.about.length || data.inspired.length);
  if (!loading && !hasAny) return null;

  return (
    <section className="mt-7" aria-label="Art connections">
      <h2 className="gd-shelf-title-main flex items-center gap-2">
        <Link2 className="w-4 h-4" />
        Art connections
      </h2>

      {loading ? (
        <p className="gd-notice flex items-center gap-2 mt-2">
          <span className="gd-spin" aria-hidden="true" />
          Asking Petros AI what this work is connected to…
        </p>
      ) : null}

      {data && data.people.length ? (
        <div className="ac-block">
          <p className="ac-head">
            <Users className="w-3.5 h-3.5" />
            Meet the creators
          </p>
          <div className="flex flex-wrap gap-2">
            {data.people.map((person) => (
              <button
                key={`${person.name}-${person.role}`}
                type="button"
                className="ac-person"
                onClick={() => onRelated(person.name)}
              >
                <span className="font-semibold text-white">{person.name}</span>
                {person.role ? <span className="text-[#9aa4b2]"> · {person.role}</span> : null}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {data && data.music.length ? (
        <div className="ac-block">
          <p className="ac-head">
            <Music2 className="w-3.5 h-3.5" />
            Music from this work
          </p>
          <div className="flex flex-col gap-2">
            {data.music.map((one) => (
              <WorkRow key={one.id} work={one} onOpen={onOpen} />
            ))}
          </div>
        </div>
      ) : null}

      {data && data.about.length ? (
        <div className="ac-block">
          <p className="ac-head">
            <BookOpen className="w-3.5 h-3.5" />
            Behind the art
          </p>
          <div className="flex flex-col gap-2">
            {data.about.map((one) => (
              <WorkRow key={one.id} work={one} onOpen={onOpen} />
            ))}
          </div>
        </div>
      ) : null}

      {data && data.inspired.length ? (
        <div className="ac-block">
          <p className="ac-head">
            <Link2 className="w-3.5 h-3.5" />
            Same universe &amp; inspired by
          </p>
          <div className="flex flex-col gap-2">
            {data.inspired.map((one) => (
              <WorkRow key={one.id} work={one} onOpen={onOpen} />
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
