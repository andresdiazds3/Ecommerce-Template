import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  Minus,
  Plus,
  ReceiptText,
  RotateCcw,
} from 'lucide-react';
import { useState } from 'react';
import { Reveal } from '@/components/Reveal';

export type SolutionId = 'custom' | 'commerce' | 'erp';

interface SolutionsShowcaseProps {
  onSelectTopic: (topic: SolutionId) => void;
}

const SOLUTIONS: Array<{
  id: SolutionId;
  index: string;
  tag?: string;
  title: string;
  summary: string;
}> = [
  {
    id: 'custom',
    index: '01',
    title: 'Proyectos a la medida',
    summary:
      'Plataformas web, sistemas internos, integraciones y productos digitales hechos desde cero según tu operación.',
  },
  {
    id: 'commerce',
    index: '02',
    title: 'Tiendas online propias',
    summary:
      'Comercio electrónico rápido en COP, con Mercado Pago, transferencia, inventario real y diseño minimalista.',
  },
  {
    id: 'erp',
    index: '03',
    tag: 'Próximamente',
    title: 'ERP + Facturación Electrónica',
    summary:
      'Punto de venta ágil, inventario, caja diaria y facturación electrónica DIAN diseñada para tenderos.',
  },
];

function formatCop(value: number): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(value);
}

/* ============================================================================
   Simulador 01: Arquitectura de software a la medida
   ============================================================================ */
const ARCH_LAYERS = [
  {
    id: 'ui',
    code: 'LAYER_01',
    title: 'Interfaz & Experiencia',
    stack: 'React · TypeScript · Tailwind',
    detail:
      'Interfaces rápidas, responsivas desde 360px y sin fricción visual. Cada pantalla responde a un flujo real del usuario.',
    specs: ['Mobile-first real', 'Cero plantillas pesadas', 'Tipado estricto'],
  },
  {
    id: 'api',
    code: 'LAYER_02',
    title: 'Backend & Integraciones',
    stack: 'Node.js · APIs REST · Webhooks',
    detail:
      'Reglas de negocio en servidor, validaciones seguras, autenticación robusta y conexión con pasarelas, correo o terceros.',
    specs: ['Validación estricta', 'Idempotencia y seguridad', 'Código mantenible'],
  },
  {
    id: 'data',
    code: 'LAYER_03',
    title: 'Datos & Operación',
    stack: 'PostgreSQL · Transacciones ACID',
    detail:
      'Modelos de datos limpios y consistentes para que tu operación crezca sin cuellos de botella ni pérdida de información.',
    specs: ['Integridad ACID', 'Despliegue en la nube', 'Propiedad 100% tuya'],
  },
] as const;

function CustomSoftwarePreview({ onCta }: { onCta: () => void }) {
  const [activeLayer, setActiveLayer] = useState<(typeof ARCH_LAYERS)[number]['id']>('ui');
  const current = ARCH_LAYERS.find((l) => l.id === activeLayer) ?? ARCH_LAYERS[0];

  return (
    <div className="flex h-full flex-col justify-between gap-6">
      <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
        <span className="font-mono text-[11px] tracking-[0.16em] text-zinc-400 uppercase">
          Arquitectura modular · Interactiva
        </span>
        <span className="font-mono text-[11px] text-zinc-500">
          Haz clic en cada capa
        </span>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        {ARCH_LAYERS.map((layer) => {
          const isSelected = layer.id === activeLayer;
          return (
            <button
              key={layer.id}
              type="button"
              onClick={() => setActiveLayer(layer.id)}
              className={`rounded-[4px] border px-3.5 py-3 text-left transition-all ${
                isSelected
                  ? 'border-zinc-950 bg-zinc-950 text-white'
                  : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400'
              }`}
            >
              <span
                className={`block font-mono text-[10px] tracking-[0.14em] ${
                  isSelected ? 'text-zinc-400' : 'text-zinc-400'
                }`}
              >
                {layer.code}
              </span>
              <span className="mt-1 block text-xs font-medium">
                {layer.title}
              </span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={current.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-4 rounded-[4px] border border-zinc-200 bg-white p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-zinc-950">
              {current.title}
            </h4>
            <span className="font-mono text-[11px] text-zinc-500">
              {current.stack}
            </span>
          </div>
          <p className="text-sm leading-relaxed text-zinc-600">
            {current.detail}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {current.specs.map((spec) => (
              <span
                key={spec}
                className="inline-flex items-center gap-1.5 rounded-[3px] border border-zinc-200 bg-zinc-50 px-2.5 py-1 font-mono text-[11px] text-zinc-700"
              >
                <Check className="h-3 w-3 text-zinc-950" />
                {spec}
              </span>
            ))}
          </div>
        </motion.div>
      </AnimatePresence>

      <div className="flex items-center justify-between border-t border-zinc-200 pt-4">
        <p className="text-xs text-zinc-500">
          ¿Tienes una idea o proceso por digitalizar?
        </p>
        <button
          type="button"
          onClick={onCta}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-950 underline-offset-4 hover:underline"
        >
          <span>Contarnos tu proyecto</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

/* ============================================================================
   Simulador 02: Tienda Online Horizon Commerce (en COP)
   ============================================================================ */
type PaymentMethod = 'mercadopago' | 'transferencia' | 'contraentrega';

const PAYMENT_OPTIONS: Array<{ id: PaymentMethod; label: string; note: string }> = [
  { id: 'mercadopago', label: 'Mercado Pago', note: 'Tarjeta, PSE o efectivo' },
  { id: 'transferencia', label: 'Transferencia', note: 'Bancolombia, Nequi o Daviplata' },
  { id: 'contraentrega', label: 'Contraentrega', note: 'Pagas al recibir' },
];

const UNIT_PRICE = 128000;
const FREE_SHIPPING_THRESHOLD = 200000;
const SHIPPING_COST = 15000;

function CommercePreview({ onCta }: { onCta: () => void }) {
  const [qty, setQty] = useState(1);
  const [method, setMethod] = useState<PaymentMethod>('mercadopago');

  const subtotal = qty * UNIT_PRICE;
  const isFreeShipping = subtotal >= FREE_SHIPPING_THRESHOLD;
  const shipping = isFreeShipping ? 0 : SHIPPING_COST;
  const total = subtotal + shipping;
  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);

  return (
    <div className="flex h-full flex-col justify-between gap-5">
      <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
        <span className="font-mono text-[11px] tracking-[0.16em] text-zinc-400 uppercase">
          Horizon Commerce · Simulador COP
        </span>
        <span className="font-mono text-[11px] text-zinc-500">
          Stock ACID en tiempo real
        </span>
      </div>

      {/* Producto interactivo */}
      <div className="flex items-center justify-between gap-4 rounded-[4px] border border-zinc-200 bg-white p-4">
        <div>
          <p className="font-mono text-[10px] tracking-[0.14em] text-zinc-400 uppercase">
            SKU · HZ-014
          </p>
          <p className="mt-0.5 text-sm font-semibold text-zinc-950">
            Chaqueta Esencial Monocromo
          </p>
          <p className="mt-0.5 font-mono text-xs text-zinc-500">
            {formatCop(UNIT_PRICE)} c/u
          </p>
        </div>

        <div className="inline-flex items-center rounded-[4px] border border-zinc-200 bg-zinc-50">
          <button
            type="button"
            aria-label="Disminuir cantidad"
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            className="flex h-8 w-8 items-center justify-center text-zinc-700 transition-colors hover:bg-zinc-200/70"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="w-8 text-center font-mono text-xs font-medium text-zinc-950">
            {qty}
          </span>
          <button
            type="button"
            aria-label="Aumentar cantidad"
            onClick={() => setQty((q) => Math.min(5, q + 1))}
            className="flex h-8 w-8 items-center justify-center text-zinc-700 transition-colors hover:bg-zinc-200/70"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Selector de método de pago */}
      <div className="space-y-2">
        <p className="font-mono text-[10px] tracking-[0.16em] text-zinc-400 uppercase">
          Método de pago
        </p>
        <div className="grid gap-2 sm:grid-cols-3">
          {PAYMENT_OPTIONS.map((opt) => {
            const active = opt.id === method;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMethod(opt.id)}
                className={`rounded-[4px] border px-3 py-2.5 text-left transition-all ${
                  active
                    ? 'border-zinc-950 bg-zinc-950 text-white'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400'
                }`}
              >
                <span className="block text-xs font-medium">{opt.label}</span>
                <span
                  className={`mt-0.5 block text-[10px] ${
                    active ? 'text-zinc-300' : 'text-zinc-400'
                  }`}
                >
                  {opt.note}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Resumen dinámico en COP */}
      <div className="space-y-2.5 rounded-[4px] border border-zinc-200 bg-white p-4 font-mono text-xs">
        <div className="flex justify-between text-zinc-500">
          <span>Envío nacional</span>
          <span>{isFreeShipping ? 'Gratis' : formatCop(shipping)}</span>
        </div>
        <div className="flex justify-between border-t border-zinc-100 pt-2.5 text-sm font-semibold text-zinc-950">
          <span>Total a pagar</span>
          <span>{formatCop(total)}</span>
        </div>
        <p className="font-sans text-[11px] text-zinc-500">
          {isFreeShipping
            ? 'Umbral alcanzado: envío gratis aplicado automáticamente.'
            : `Agrega ${formatCop(remaining)} más para activar envío gratis.`}
        </p>
      </div>

      <div className="flex items-center justify-between border-t border-zinc-200 pt-4">
        <p className="text-xs text-zinc-500">
          Tu marca, tu dominio y tu catálogo listos para vender.
        </p>
        <button
          type="button"
          onClick={onCta}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-950 underline-offset-4 hover:underline"
        >
          <span>Quiero mi tienda</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

/* ============================================================================
   Simulador 03: ERP + Facturación Electrónica DIAN para Tenderos (Próximamente)
   ============================================================================ */
const POS_CATALOG = [
  { id: 'cafe', name: 'Café Molido 500g', price: 14500 },
  { id: 'arroz', name: 'Arroz Blanco 1kg', price: 4800 },
  { id: 'aceite', name: 'Aceite Vegetal 1L', price: 9600 },
  { id: 'leche', name: 'Leche Entera 1L', price: 4400 },
] as const;

type PosItemId = (typeof POS_CATALOG)[number]['id'];

function ErpPosPreview({ onCta }: { onCta: () => void }) {
  const [cart, setCart] = useState<Record<PosItemId, number>>({
    cafe: 1,
    arroz: 2,
    aceite: 0,
    leche: 0,
  });
  const [invoiced, setInvoiced] = useState(false);

  const lines = POS_CATALOG.filter((item) => cart[item.id] > 0);
  const total = lines.reduce((sum, item) => sum + item.price * cart[item.id], 0);
  const itemsCount = lines.reduce((sum, item) => sum + cart[item.id], 0);

  function addItem(id: PosItemId) {
    setInvoiced(false);
    setCart((prev) => ({ ...prev, [id]: prev[id] + 1 }));
  }

  function resetPos() {
    setInvoiced(false);
    setCart({ cafe: 0, arroz: 0, aceite: 0, leche: 0 });
  }

  return (
    <div className="flex h-full flex-col justify-between gap-5">
      <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
        <span className="font-mono text-[11px] tracking-[0.16em] text-zinc-400 uppercase">
          Horizon ERP · Vista previa POS + DIAN
        </span>
        <span className="rounded-[2px] border border-zinc-300 bg-white px-2 py-0.5 font-mono text-[10px] tracking-[0.12em] text-zinc-700 uppercase">
          En desarrollo
        </span>
      </div>

      {/* Botones rápidos de mostrador */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="font-mono text-[10px] tracking-[0.16em] text-zinc-400 uppercase">
            Toca para registrar venta en mostrador
          </p>
          {itemsCount > 0 ? (
            <button
              type="button"
              onClick={resetPos}
              className="inline-flex items-center gap-1 font-mono text-[10px] text-zinc-400 transition-colors hover:text-zinc-950"
            >
              <RotateCcw className="h-3 w-3" />
              Limpiar
            </button>
          ) : null}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {POS_CATALOG.map((item) => {
            const count = cart[item.id];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => addItem(item.id)}
                className="group flex items-center justify-between rounded-[4px] border border-zinc-200 bg-white px-3 py-2.5 text-left transition-colors hover:border-zinc-950"
              >
                <div className="min-w-0">
                  <span className="block truncate text-xs font-medium text-zinc-950">
                    {item.name}
                  </span>
                  <span className="block font-mono text-[11px] text-zinc-500">
                    {formatCop(item.price)}
                  </span>
                </div>
                <span
                  className={`ml-2 flex h-5 min-w-[1.25rem] items-center justify-center rounded-[2px] px-1 font-mono text-[10px] ${
                    count > 0
                      ? 'bg-zinc-950 text-white'
                      : 'bg-zinc-100 text-zinc-500 group-hover:bg-zinc-200'
                  }`}
                >
                  {count > 0 ? count : '+'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tirilla electrónica */}
      <div className="rounded-[4px] border border-zinc-200 bg-white p-4">
        <div className="flex items-center justify-between font-mono text-xs">
          <span className="text-zinc-500">
            {itemsCount} {itemsCount === 1 ? 'producto' : 'productos'} en caja
          </span>
          <span className="text-sm font-semibold text-zinc-950">
            {formatCop(total)}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3">
          {invoiced ? (
            <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-900">
              <Check className="h-3.5 w-3.5 text-zinc-950" />
              <span>FE-00482 emitida · DIAN OK · Inventario descontado</span>
            </div>
          ) : (
            <span className="text-xs text-zinc-500">
              Descuenta stock y genera factura electrónica en un toque.
            </span>
          )}

          <button
            type="button"
            disabled={itemsCount === 0}
            onClick={() => setInvoiced(true)}
            className="inline-flex items-center gap-1.5 rounded-[4px] bg-zinc-950 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-400"
          >
            <ReceiptText className="h-3.5 w-3.5" />
            <span>{invoiced ? 'Factura emitida' : 'Simular factura DIAN'}</span>
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-zinc-200 pt-4">
        <p className="text-xs text-zinc-500">
          Acceso anticipado para tiendas y minimercados.
        </p>
        <button
          type="button"
          onClick={onCta}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-950 underline-offset-4 hover:underline"
        >
          <span>Unirme a la lista</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function SolutionsShowcase({ onSelectTopic }: SolutionsShowcaseProps) {
  const [selected, setSelected] = useState<SolutionId>('custom');

  function handleJumpToContact(topic: SolutionId) {
    onSelectTopic(topic);
    document.getElementById('contacto')?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <section
      id="soluciones"
      className="mx-auto max-w-6xl scroll-mt-24 px-5 pb-20 sm:px-8 sm:pb-28"
    >
      <Reveal className="mb-10 flex flex-col justify-between gap-4 sm:mb-14 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[11px] font-medium tracking-[0.22em] text-zinc-400 uppercase">
            02 / Soluciones
          </p>
          <h2 className="mt-2 text-2xl font-medium tracking-[-0.02em] text-zinc-950 sm:text-4xl">
            Tres líneas, un mismo estándar.
          </h2>
        </div>
        <p className="max-w-sm text-sm text-zinc-500">
          Selecciona cada línea para explorar cómo funciona en la práctica.
        </p>
      </Reveal>

      <div className="grid gap-8 lg:grid-cols-12 lg:gap-10">
        {/* Selector izquierdo */}
        <div className="flex flex-col border-t border-zinc-200 lg:col-span-5">
          {SOLUTIONS.map((item) => {
            const isActive = selected === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelected(item.id)}
                className={`group relative border-b border-zinc-200 py-6 text-left transition-colors ${
                  isActive ? 'text-zinc-950' : 'text-zinc-400 hover:text-zinc-700'
                }`}
              >
                {isActive ? (
                  <motion.span
                    layoutId="solution-active-bar"
                    transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                    className="absolute inset-y-0 left-0 w-[2px] bg-zinc-950"
                  />
                ) : null}

                <div className="pl-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-[11px] tracking-[0.18em]">
                      {item.index}
                    </span>
                    {item.tag ? (
                      <span className="rounded-[2px] border border-zinc-300 px-2 py-0.5 font-mono text-[10px] tracking-[0.14em] text-zinc-600 uppercase">
                        {item.tag}
                      </span>
                    ) : null}
                  </div>
                  <h3 className="mt-2 text-lg font-medium tracking-tight text-zinc-950">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-zinc-500">
                    {item.summary}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Lienzo interactivo derecho */}
        <div className="rounded-[6px] border border-zinc-200 bg-[#fafafa] p-5 sm:p-7 lg:col-span-7">
          <AnimatePresence mode="wait">
            <motion.div
              key={selected}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="h-full"
            >
              {selected === 'custom' ? (
                <CustomSoftwarePreview onCta={() => handleJumpToContact('custom')} />
              ) : null}
              {selected === 'commerce' ? (
                <CommercePreview onCta={() => handleJumpToContact('commerce')} />
              ) : null}
              {selected === 'erp' ? (
                <ErpPosPreview onCta={() => handleJumpToContact('erp')} />
              ) : null}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
