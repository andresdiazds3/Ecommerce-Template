import { ArrowUpRight, Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { Reveal } from '@/components/Reveal';
import type { SolutionId } from '@/components/SolutionsShowcase';
import { horizonConfig } from '@/config/horizon.config';

interface ContactSectionProps {
  selectedTopic: SolutionId;
  onSelectTopic: (topic: SolutionId) => void;
}

const TOPICS = [
  {
    id: 'custom' as SolutionId,
    label: 'Proyecto a la medida',
    prompt: 'un proyecto de software a la medida',
  },
  {
    id: 'commerce' as SolutionId,
    label: 'Tienda Online',
    prompt: 'una tienda online con Horizon Commerce',
  },
  {
    id: 'erp' as SolutionId,
    label: 'Acceso anticipado ERP',
    prompt: 'el acceso anticipado al ERP con Facturación Electrónica para tenderos',
  },
] as const;

export function ContactSection({
  selectedTopic,
  onSelectTopic,
}: ContactSectionProps) {
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);

  const currentTopic =
    TOPICS.find((item) => item.id === selectedTopic) ?? TOPICS[0];

  const trimmedName = name.trim();
  const trimmedNote = note.trim();

  const composedMessage = [
    `Hola Horizon${trimmedName ? `, soy ${trimmedName}` : ''}.`,
    `Me interesa conversar sobre ${currentTopic.prompt}.`,
    trimmedNote ? `Contexto: ${trimmedNote}` : '',
  ]
    .filter(Boolean)
    .join(' ');

  async function handleCopyEmail() {
    try {
      await navigator.clipboard.writeText(horizonConfig.contactEmail);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // Fallback silencioso si el navegador bloquea el portapapeles
    }
  }

  function handleInstagramClick() {
    try {
      void navigator.clipboard.writeText(composedMessage);
      setCopiedMessage(true);
      window.setTimeout(() => setCopiedMessage(false), 3200);
    } catch {
      // Fallback silencioso
    }
  }

  return (
    <section
      id="contacto"
      className="mx-auto max-w-6xl scroll-mt-16 px-5 py-20 sm:px-8 sm:py-28"
    >
      <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
        <Reveal className="lg:col-span-5">
          <p className="font-mono text-[11px] font-medium tracking-[0.22em] text-zinc-400 uppercase">
            04 / Contacto
          </p>
          <h2 className="mt-3 text-3xl font-medium tracking-[-0.025em] text-zinc-950 sm:text-4xl">
            Construyamos algo que valga la pena.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-zinc-500 sm:text-base">
            Estamos tomando nuevos proyectos a la medida y acompañando marcas en
            su salida a comercio digital. Escríbenos directo, sin formularios
            interminables.
          </p>

          <div className="mt-8 border-t border-zinc-200 pt-6">
            <p className="font-mono text-[10px] tracking-[0.18em] text-zinc-400 uppercase">
              Correo directo
            </p>
            <div className="mt-2 flex items-center gap-3">
              <a
                href={`mailto:${horizonConfig.contactEmail}`}
                className="text-sm font-medium text-zinc-950 underline-offset-4 hover:underline"
              >
                {horizonConfig.contactEmail}
              </a>
              <button
                type="button"
                onClick={handleCopyEmail}
                className="inline-flex items-center gap-1 rounded-[3px] border border-zinc-200 px-2 py-1 font-mono text-[10px] text-zinc-600 transition-colors hover:border-zinc-950 hover:text-zinc-950"
              >
                {copiedEmail ? (
                  <>
                    <Check className="h-3 w-3" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copiar
                  </>
                )}
              </button>
            </div>
          </div>
        </Reveal>

        <Reveal delay={0.08} className="lg:col-span-7">
          <div className="space-y-6 rounded-[6px] border border-zinc-200 bg-[#fafafa] p-6 sm:p-8">
            <div className="space-y-2.5">
              <label className="block font-mono text-[11px] tracking-[0.16em] text-zinc-500 uppercase">
                ¿Qué quieres construir?
              </label>
              <div className="flex flex-wrap gap-2">
                {TOPICS.map((topic) => {
                  const active = topic.id === selectedTopic;
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => onSelectTopic(topic.id)}
                      className={`rounded-[4px] border px-3.5 py-2 text-xs font-medium transition-colors ${
                        active
                          ? 'border-zinc-950 bg-zinc-950 text-white'
                          : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400'
                      }`}
                    >
                      {topic.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="contact-name"
                  className="block font-mono text-[11px] tracking-[0.14em] text-zinc-500 uppercase"
                >
                  Tu nombre (opcional)
                </label>
                <input
                  id="contact-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Camilo"
                  className="h-10 w-full rounded-[4px] border border-zinc-200 bg-white px-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="contact-note"
                  className="block font-mono text-[11px] tracking-[0.14em] text-zinc-500 uppercase"
                >
                  Cuéntanos brevemente
                </label>
                <input
                  id="contact-note"
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Ej. Plataforma de reservas, tienda de ropa..."
                  className="h-10 w-full rounded-[4px] border border-zinc-200 bg-white px-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-col justify-between gap-4 border-t border-zinc-200 pt-5 sm:flex-row sm:items-center">
              <p className="font-mono text-[11px] text-zinc-400">
                {copiedMessage
                  ? 'Mensaje copiado · Pégalo en el DM de Instagram'
                  : `DM directo en Instagram · @${horizonConfig.instagramHandle}`}
              </p>
              <a
                href={horizonConfig.instagramDmUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleInstagramClick}
                className="group inline-flex h-11 items-center justify-center gap-2 rounded-[4px] bg-zinc-950 px-5 text-sm font-medium text-white transition-colors hover:bg-zinc-800"
              >
                <span>Escribir por Instagram</span>
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </a>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
