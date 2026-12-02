import { Button } from '@astryxdesign/core';
import { ArrowRight, CreditCard, MessageCircle, Truck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { catalogApi } from '@/features/catalog/api/catalog.api';
import {
  ProductCard,
  ProductCardSkeleton,
} from '@/features/catalog/components/ProductCard';
import type {
  PublicCategory,
  PublicProduct,
} from '@/features/catalog/dto/catalog.dto';
import { formatCOP } from '@/shared/utils/currency';

const STORE_PROMISES = [
  {
    icon: Truck,
    title: 'Envíos a toda Colombia',
    detail: 'Despacho ágil y seguimiento claro desde tu portal de pedidos.',
  },
  {
    icon: CreditCard,
    title: 'Pago online protegido',
    detail: 'Tarjetas, PSE y efectivo a través de Mercado Pago Checkout Pro.',
  },
  {
    icon: MessageCircle,
    title: 'Transferencia directa',
    detail: 'Bancolombia, Nequi o Daviplata con atención rápida por WhatsApp.',
  },
];

/**
 * Portada editorial de la tienda (inspirada en COS, Mattelsa y Apple Store).
 * Conecta directamente con categorías y productos reales desde PostgreSQL / R2.
 */
export function HomePage() {
  const navigate = useNavigate();
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [categories, setCategories] = useState<PublicCategory[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      catalogApi.listProducts({ sort: 'newest', limit: 8 }),
      catalogApi.listCategories(),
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
  }, []);

  const heroProduct =
    products.find((p) => p.images.length > 0) ?? products[0] ?? null;
  const heroImage =
    heroProduct?.images.find((img) => img.isPrimary) ??
    heroProduct?.images[0] ??
    null;

  return (
    <div className="space-y-16 sm:space-y-24">
      {/* Hero editorial asimétrico */}
      <section className="overflow-hidden rounded-2xl bg-[#f5f5f3]">
        <div className="grid items-center lg:grid-cols-12">
          <div className="space-y-6 px-6 py-12 sm:px-12 sm:py-16 lg:col-span-7 lg:py-20">
            <p className="text-[11px] font-semibold tracking-[0.2em] text-zinc-500 uppercase">
              Nueva Colección · 2026
            </p>

            <h1 className="max-w-xl text-4xl font-semibold tracking-tight text-zinc-950 sm:text-5xl sm:leading-[1.06] lg:text-[56px]">
              Esenciales diseñados para durar.
            </h1>

            <p className="max-w-md text-sm leading-relaxed text-zinc-600 sm:text-base">
              Siluetas limpias, materiales seleccionados y básicos atemporales
              pensados para acompañarte todos los días.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button
                label="Explorar catálogo"
                variant="primary"
                size="lg"
                icon={<ArrowRight className="h-4 w-4" />}
                onClick={() => navigate('/catalogo')}
              />
              <Button
                label="Ver ofertas"
                variant="secondary"
                size="lg"
                onClick={() => navigate('/catalogo?onSale=true')}
              />
            </div>
          </div>

          <div className="relative h-80 w-full bg-[#eaeae6] sm:h-96 lg:col-span-5 lg:h-full lg:min-h-[460px]">
            {heroImage && heroProduct ? (
              <Link
                to={`/producto/${heroProduct.slug}`}
                className="group relative block h-full w-full overflow-hidden"
              >
                <img
                  src={heroImage.url}
                  alt={heroProduct.name}
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                />
                <div className="absolute inset-x-4 bottom-4 flex items-center justify-between rounded-lg bg-white/90 px-4 py-3 backdrop-blur-md">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-zinc-950">
                      {heroProduct.name}
                    </p>
                    <p className="text-xs text-zinc-600">
                      {formatCOP(
                        heroProduct.hasVariantPricing
                          ? heroProduct.minEffectivePrice
                          : heroProduct.pricing.effectivePrice,
                      )}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-zinc-950" />
                </div>
              </Link>
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center p-8 text-center">
                <img
                  src="/horizon-logo.jpg"
                  alt="Horizon"
                  className="h-28 w-28 rounded-xl object-cover shadow-md"
                />
                <p className="mt-4 text-xs tracking-[0.18em] text-zinc-500 uppercase">
                  Horizon Essentials
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Navegación rápida por categorías reales */}
      {categories.length > 0 ? (
        <section className="space-y-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.18em] text-zinc-400 uppercase">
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
            {categories.map((category) => (
              <Link
                key={category.id}
                to={`/catalogo?category=${encodeURIComponent(category.slug)}`}
                className="group flex items-center justify-between rounded-xl border border-zinc-200/80 bg-white px-5 py-4 transition-colors hover:border-zinc-950"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-zinc-950">
                    {category.name}
                  </p>
                  {category.description ? (
                    <p className="mt-0.5 line-clamp-1 text-xs text-zinc-500">
                      {category.description}
                    </p>
                  ) : null}
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:text-zinc-950" />
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* Grilla editorial de destacados */}
      <section className="space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.18em] text-zinc-400 uppercase">
              Selección
            </p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight text-zinc-950 sm:text-2xl">
              Recién llegados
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
          <div className="rounded-xl border border-zinc-200 bg-[#fafaf9] py-16 text-center">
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

      {/* Franja sobria de confianza (sin tarjetas ruidosas) */}
      <section className="border-y border-zinc-200 py-10">
        <div className="grid gap-8 sm:grid-cols-3">
          {STORE_PROMISES.map(({ icon: Icon, title, detail }) => (
            <div key={title} className="flex items-start gap-3.5">
              <Icon className="mt-0.5 h-5 w-5 shrink-0 stroke-[1.6] text-zinc-950" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-zinc-950">{title}</h3>
                <p className="text-xs leading-relaxed text-zinc-500">
                  {detail}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
