import { ArrowDown, ArrowRight, CreditCard, MessageCircle, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStoreSettingsStore } from '@/features/admin/settings/store/storeSettings.store';
import { catalogApi } from '@/features/catalog/api/catalog.api';
import {
  ProductCard,
  ProductCardSkeleton,
} from '@/features/catalog/components/ProductCard';
import type {
  PublicCategory,
  PublicProduct,
} from '@/features/catalog/dto/catalog.dto';
import { HorizonMarkSvg } from '@/shared/components/ui/HorizonMarkSvg';

const STORE_PROMISES = [
  {
    index: '01',
    icon: Truck,
    title: 'Envíos a toda Colombia',
    detail: 'Despacho ágil y seguimiento claro desde tu portal de pedidos.',
  },
  {
    index: '02',
    icon: CreditCard,
    title: 'Pago online protegido',
    detail: 'Tarjetas, PSE y efectivo a través de Mercado Pago Checkout Pro.',
  },
  {
    index: '03',
    icon: MessageCircle,
    title: 'Transferencia directa',
    detail: 'Bancolombia, Nequi o Daviplata con atención rápida por WhatsApp.',
  },
];

/**
 * Portada insignia de Horizon Commerce Core:
 * - Hero minimalista full-bleed en negro puro con la "H" monumental animada y "HORIZON STORE".
 * - Al hacer scroll, el contenido comercial sube como overlay blanco sobre el hero negro.
 */
export function HomePage() {
  const enableCategories = useStoreSettingsStore(
    (state) => state.enableCategories,
  );
  const loadStoreSettings = useStoreSettingsStore((state) => state.load);
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [categories, setCategories] = useState<PublicCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      catalogApi.listProducts({ sort: 'newest', limit: 8 }),
      catalogApi.listCategories(),
      loadStoreSettings(),
    ])
      .then(([catalogRes, categoryList]) => {
        if (!active) return;
        setProducts(catalogRes.products);
        setCategories(categoryList);
      })
      .catch(() => {
        // Silencioso en portada: mantiene el hero navegable aunque falle la red
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [loadStoreSettings]);

  const showCategories =
    enableCategories &&
    (products[0]?.enableCategories ?? true) &&
    categories.length > 0;

  return (
    <div className="relative bg-black">
      {/* ====================================================================
          HERO FULL-BLEED EN NEGRO PURO: SOLO LA "H" + HORIZON STORE
          ==================================================================== */}
      <section className="sticky top-16 z-0 flex min-h-[calc(100svh-6rem)] w-full flex-col items-center justify-between overflow-x-clip overflow-y-hidden bg-black px-4 text-white">
        {/* Retícula tecnológica animada + viñeta hacia negro absoluto */}
        <div
          aria-hidden="true"
          className="hz-hero-grid pointer-events-none absolute inset-0 opacity-90"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 48%, rgba(255,255,255,0.065) 0%, rgba(0,0,0,0.45) 48%, rgba(0,0,0,0.97) 100%)',
          }}
        />

        {/* Línea de escaneo vertical y haz diagonal */}
        <div
          aria-hidden="true"
          className="hz-hero-scanline pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-transparent via-white/[0.06] to-transparent"
        />
        <div
          aria-hidden="true"
          className="hz-hero-beam pointer-events-none absolute inset-y-0 left-0 w-56 bg-gradient-to-r from-transparent via-white/[0.06] to-transparent"
        />

        {/* Espaciador superior para balance óptico */}
        <div aria-hidden="true" className="h-8" />

        {/* Centro absoluto: H monumental + HORIZON STORE */}
        <div className="relative z-10 flex flex-col items-center justify-center">
          <div className="relative flex aspect-square w-64 items-center justify-center sm:w-80 lg:w-96">
            {/* Ejes de precisión sutiles */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-[-20%] top-1/2 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-[-14%] left-1/2 w-px bg-gradient-to-b from-transparent via-white/15 to-transparent"
            />

            {/* H sólida con respiración */}
            <HorizonMarkSvg className="hz-hero-mark-float relative z-10 h-[82%] w-[82%] text-white" />

            {/* Trazado láser animado sobre el contorno exacto de la H */}
            <HorizonMarkSvg
              outlineOnly
              className="hz-hero-mark-trace pointer-events-none absolute z-20 h-[82%] w-[82%] text-white"
            />
          </div>

          <h1 className="mt-4 pl-[0.42em] font-mono text-xs font-medium tracking-[0.42em] text-zinc-300 uppercase sm:text-sm">
            HORIZON STORE
          </h1>
        </div>

        {/* Indicador mínimo para bajar al overlay blanco */}
        <div className="relative z-10 pb-8 pt-4">
          <a
            href="#tienda-contenido"
            aria-label="Deslizar hacia la tienda"
            className="group inline-flex h-9 w-9 items-center justify-center text-zinc-500 transition-colors hover:text-white"
          >
            <ArrowDown className="h-4 w-4 transition-transform group-hover:translate-y-0.5" />
          </a>
        </div>
      </section>

      {/* ====================================================================
          OVERLAY BLANCO QUE SUBE POR ENCIMA DEL HERO NEGRO AL SCROLLEAR
          ==================================================================== */}
      <div
        id="tienda-contenido"
        className="relative z-20 rounded-t-[20px] bg-white shadow-[0_-24px_70px_rgba(0,0,0,0.65)] sm:rounded-t-[28px]"
      >
        <div className="mx-auto max-w-7xl space-y-16 px-4 py-14 sm:space-y-24 sm:px-6 sm:py-20 lg:px-8">
          {/* Navegación rápida por categorías reales (oculta cuando enableCategories = false) */}
          {showCategories ? (
            <section className="space-y-5">
              <div className="flex items-end justify-between gap-4 border-b border-zinc-200 pb-4">
                <div>
                  <p className="font-mono text-[10px] font-medium tracking-[0.2em] text-zinc-400 uppercase">
                    Explorar
                  </p>
                  <h2 className="mt-1 text-xl font-semibold tracking-tight text-zinc-950 sm:text-2xl">
                    Compra por categoría
                  </h2>
                </div>
                <Link
                  to="/catalogo"
                  className="text-xs font-medium text-zinc-600 underline-offset-4 hover:text-zinc-950 hover:underline"
                >
                  Ver todo
                </Link>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {categories.map((category, idx) => (
                  <Link
                    key={category.id}
                    to={`/catalogo?category=${encodeURIComponent(category.slug)}`}
                    className="group flex items-center justify-between rounded-[4px] border border-zinc-200 bg-white px-5 py-4 transition-colors hover:border-zinc-950 hover:bg-zinc-950"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] tracking-[0.16em] text-zinc-400">
                        {String(idx + 1).padStart(2, '0')}
                      </p>
                      <p className="mt-1 truncate text-sm font-semibold text-zinc-950 transition-colors group-hover:text-white">
                        {category.name}
                      </p>
                      {category.description ? (
                        <p className="mt-0.5 line-clamp-1 text-xs text-zinc-500 transition-colors group-hover:text-zinc-300">
                          {category.description}
                        </p>
                      ) : null}
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-zinc-400 transition-all group-hover:translate-x-0.5 group-hover:text-white" />
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          {/* Grilla editorial de destacados */}
          <section className="space-y-6">
            <div className="flex items-end justify-between gap-4 border-b border-zinc-200 pb-4">
              <div>
                <p className="font-mono text-[10px] font-medium tracking-[0.2em] text-zinc-400 uppercase">
                  {showCategories ? 'Selección' : 'Catálogo'}
                </p>
                <h2 className="mt-1 text-xl font-semibold tracking-tight text-zinc-950 sm:text-2xl">
                  {showCategories ? 'Recién llegados' : 'Nuestros productos'}
                </h2>
              </div>
              <Link
                to="/catalogo"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-950 underline-offset-4 hover:underline"
              >
                <span>Ver catálogo completo</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {isLoading ? (
              <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, index) => (
                  <ProductCardSkeleton key={index} />
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="rounded-[4px] border border-zinc-200 bg-zinc-50 py-16 text-center">
                <p className="text-sm text-zinc-600">
                  Pronto publicaremos nuestra nueva colección.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </section>

          {/* Franja sobria de confianza */}
          <section className="border-y border-zinc-200 py-10">
            <div className="grid gap-8 sm:grid-cols-3">
              {STORE_PROMISES.map(({ index, icon: Icon, title, detail }) => (
                <div key={title} className="space-y-2.5">
                  <div className="flex items-center justify-between text-zinc-400">
                    <span className="font-mono text-[10px] tracking-[0.18em]">
                      {index}
                    </span>
                    <Icon className="h-4 w-4 stroke-[1.6] text-zinc-950" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-zinc-950">
                      {title}
                    </h3>
                    <p className="text-xs leading-relaxed text-zinc-500">
                      {detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
