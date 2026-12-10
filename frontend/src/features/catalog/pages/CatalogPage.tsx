import {
  BottomSheet,
  Button,
  Divider,
  Pagination,
  Selector,
  Switch,
  TextInput,
} from '@astryxdesign/core';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useStoreSettingsStore } from '@/features/admin/settings/store/storeSettings.store';
import { catalogApi } from '@/features/catalog/api/catalog.api';
import {
  ProductCard,
  ProductCardSkeleton,
} from '@/features/catalog/components/ProductCard';
import type {
  CatalogPagination,
  CatalogSort,
  PublicCategory,
  PublicProduct,
} from '@/features/catalog/dto/catalog.dto';
import { extractApiErrorMessage } from '@/features/auth/api/auth.api';
import { AlertBanner } from '@/shared/components/ui/AlertBanner';

const SORT_OPTIONS = [
  { value: 'newest', label: 'Más recientes' },
  { value: 'price_asc', label: 'Menor precio' },
  { value: 'price_desc', label: 'Mayor precio' },
];

function parseSort(value: string | null): CatalogSort {
  if (value === 'price_asc' || value === 'price_desc') return value;
  return 'newest';
}

/**
 * Escaparate público responsive (HU-10 / RF-02):
 * - Sincronizado con query params de URL (enlaces compartibles).
 * - Pills de categorías reales, buscador con debounce, ordenamiento y filtro de ofertas.
 * - Drawer inferior nativo (`BottomSheet` de Meta Astryx) para móvil (360px+).
 */
export function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const enableCategories = useStoreSettingsStore(
    (state) => state.enableCategories,
  );
  const isSettingsLoaded = useStoreSettingsStore((state) => state.isLoaded);
  const loadStoreSettings = useStoreSettingsStore((state) => state.load);

  const rawCategorySlug = searchParams.get('category') ?? '';
  const categorySlug = enableCategories ? rawCategorySlug : '';
  const urlSearch = searchParams.get('search') ?? '';
  const onSaleOnly = searchParams.get('onSale') === 'true';
  const sort = parseSort(searchParams.get('sort'));
  const rawPage = Number.parseInt(searchParams.get('page') ?? '1', 10);
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [prevUrlSearch, setPrevUrlSearch] = useState(urlSearch);
  if (prevUrlSearch !== urlSearch) {
    setPrevUrlSearch(urlSearch);
    setSearchInput(urlSearch);
  }

  const [categories, setCategories] = useState<PublicCategory[]>([]);
  const [catalogState, setCatalogState] = useState<{
    queryKey: string;
    products: PublicProduct[];
    pagination: CatalogPagination;
    errorMessage: string | null;
  }>({
    queryKey: '',
    products: [],
    pagination: { page: 1, limit: 12, total: 0, totalPages: 1 },
    errorMessage: null,
  });
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);

  const queryKey = `${urlSearch}|${categorySlug}|${onSaleOnly}|${sort}|${page}`;
  const isLoading = catalogState.queryKey !== queryKey;
  const { products, pagination, errorMessage } = catalogState;

  // Debounce de búsqueda hacia la URL (300 ms)
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === urlSearch) return;

    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      if (trimmed) {
        next.set('search', trimmed);
      } else {
        next.delete('search');
      }
      next.delete('page');
      setSearchParams(next, { replace: true });
    }, 300);

    return () => window.clearTimeout(timer);
  }, [searchInput, urlSearch, searchParams, setSearchParams]);

  // Carga categorías públicas y flags de tienda una sola vez
  useEffect(() => {
    let active = true;
    void loadStoreSettings();
    catalogApi
      .listCategories()
      .then((list) => {
        if (active) setCategories(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [loadStoreSettings]);

  // Carga productos del catálogo ante cualquier cambio de filtro/página
  useEffect(() => {
    let active = true;

    catalogApi
      .listProducts({
        search: urlSearch || undefined,
        category: categorySlug || undefined,
        onSale: onSaleOnly || undefined,
        sort,
        page,
        limit: 12,
      })
      .then((res) => {
        if (!active) return;
        setCatalogState({
          queryKey,
          products: res.products,
          pagination: res.pagination,
          errorMessage: null,
        });
      })
      .catch((error) => {
        if (!active) return;
        setCatalogState((prev) => ({
          ...prev,
          queryKey,
          errorMessage: extractApiErrorMessage(error),
        }));
      });

    return () => {
      active = false;
    };
  }, [queryKey, urlSearch, categorySlug, onSaleOnly, sort, page]);

  function updateParam(
    key: string,
    value: string | null,
    resetPage = true,
  ) {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    if (resetPage) next.delete('page');
    setSearchParams(next);
  }

  function clearAllFilters() {
    setSearchInput('');
    setSearchParams(new URLSearchParams());
  }

  const activeCategory = useMemo(
    () => categories.find((c) => c.slug === categorySlug) ?? null,
    [categories, categorySlug],
  );

  const hasActiveFilters = Boolean(
    categorySlug || urlSearch || onSaleOnly || sort !== 'newest',
  );

  const activeFilterCount =
    (categorySlug ? 1 : 0) + (onSaleOnly ? 1 : 0) + (sort !== 'newest' ? 1 : 0);

  return (
    <div className="space-y-8">
      {/* Encabezado editorial — versión oscura de alto contraste cuando se filtran Ofertas */}
      {onSaleOnly ? (
        <div className="relative overflow-hidden rounded-[6px] border border-zinc-900 bg-black px-6 py-8 text-white sm:px-8 sm:py-10">
          <div
            aria-hidden="true"
            className="hz-hero-grid pointer-events-none absolute inset-0 opacity-45"
          />
          <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-2">
              <p className="font-mono text-[10px] font-medium tracking-[0.22em] text-zinc-400 uppercase">
                OFERTAS // PRECIOS ESPECIALES
              </p>
              <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                {activeCategory ? `Ofertas · ${activeCategory.name}` : 'Ofertas de temporada'}
              </h1>
              <p className="max-w-xl text-xs leading-relaxed text-zinc-400 sm:text-sm">
                Selección activa con descuento directo en pesos colombianos.
              </p>
            </div>
            <p className="font-mono text-xs tracking-wider text-zinc-300 uppercase">
              {isLoading
                ? 'Actualizando...'
                : `${pagination.total} producto${pagination.total === 1 ? '' : 's'}`}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-2 border-b border-zinc-200/80 pb-6">
          <p className="font-mono text-[10px] font-medium tracking-[0.2em] text-zinc-400 uppercase">
            Colección
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
            <h1 className="text-3xl font-semibold tracking-tight text-zinc-950 sm:text-4xl">
              {activeCategory ? activeCategory.name : 'Catálogo'}
            </h1>
            <p className="font-mono text-xs text-zinc-500">
              {isLoading
                ? 'Actualizando...'
                : `${pagination.total} producto${pagination.total === 1 ? '' : 's'}`}
            </p>
          </div>
          {activeCategory?.description ? (
            <p className="max-w-2xl text-sm text-zinc-600">
              {activeCategory.description}
            </p>
          ) : null}
        </div>
      )}

      {/* Pestañas arquitectónicas de categorías (ocultas si enableCategories = false) */}
      {isSettingsLoaded && enableCategories && categories.length > 0 ? (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          <button
            type="button"
            onClick={() => updateParam('category', null)}
            className={`shrink-0 rounded-[3px] border px-3.5 py-1.5 text-xs font-medium tracking-wide transition-colors ${
              !categorySlug
                ? 'border-zinc-950 bg-zinc-950 text-white'
                : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-950 hover:text-zinc-950'
            }`}
          >
            Todos
          </button>
          {categories.map((cat) => {
            const isActive = cat.slug === categorySlug;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => updateParam('category', cat.slug)}
                className={`shrink-0 rounded-[3px] border px-3.5 py-1.5 text-xs font-medium tracking-wide transition-colors ${
                  isActive
                    ? 'border-zinc-950 bg-zinc-950 text-white'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-950 hover:text-zinc-950'
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </div>
      ) : null}

      {/* Barra de búsqueda + controles de filtro/ordenamiento */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="w-full md:max-w-md">
          <TextInput
            label="Buscar productos"
            isLabelHidden
            size="md"
            width="100%"
            startIcon={<Search className="h-4 w-4 text-zinc-400" />}
            value={searchInput}
            onChange={setSearchInput}
            placeholder="Buscar por nombre, color o referencia..."
          />
        </div>

        {/* Controles escritorio */}
        <div className="hidden items-center gap-4 md:flex">
          <Switch
            label="Solo ofertas"
            size="sm"
            value={onSaleOnly}
            onChange={(checked) => updateParam('onSale', checked ? 'true' : null)}
          />
          <div className="w-48">
            <Selector
              label="Ordenar por"
              isLabelHidden
              size="md"
              width="100%"
              options={SORT_OPTIONS}
              value={sort}
              onChange={(val) =>
                updateParam('sort', val === 'newest' ? null : val)
              }
            />
          </div>
        </div>

        {/* Botón de filtros móvil (abre BottomSheet en zona del pulgar) */}
        <div className="flex items-center justify-between gap-2 md:hidden">
          <Button
            label={
              activeFilterCount > 0
                ? `Filtrar y ordenar (${activeFilterCount})`
                : 'Filtrar y ordenar'
            }
            variant="secondary"
            size="md"
            width="100%"
            icon={<SlidersHorizontal className="h-4 w-4" />}
            onClick={() => setIsFilterSheetOpen(true)}
          />
        </div>
      </div>

      {/* Etiquetas de filtros activos con limpieza en 1 toque */}
      {hasActiveFilters ? (
        <div className="flex flex-wrap items-center gap-2">
          {activeCategory ? (
            <button
              type="button"
              onClick={() => updateParam('category', null)}
              className="inline-flex items-center gap-1.5 rounded-[3px] border border-zinc-300 bg-white px-2.5 py-1 text-xs text-zinc-800 hover:border-zinc-950"
            >
              <span>Categoría: {activeCategory.name}</span>
              <X className="h-3 w-3" />
            </button>
          ) : null}
          {urlSearch ? (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                updateParam('search', null);
              }}
              className="inline-flex items-center gap-1.5 rounded-[3px] border border-zinc-300 bg-white px-2.5 py-1 text-xs text-zinc-800 hover:border-zinc-950"
            >
              <span>Búsqueda: &ldquo;{urlSearch}&rdquo;</span>
              <X className="h-3 w-3" />
            </button>
          ) : null}
          {onSaleOnly ? (
            <button
              type="button"
              onClick={() => updateParam('onSale', null)}
              className="inline-flex items-center gap-1.5 rounded-[3px] border border-zinc-950 bg-zinc-950 px-2.5 py-1 text-xs text-white hover:bg-zinc-800"
            >
              <span>Solo ofertas</span>
              <X className="h-3 w-3" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={clearAllFilters}
            className="text-xs font-medium text-zinc-500 underline-offset-4 hover:text-zinc-950 hover:underline"
          >
            Limpiar todo
          </button>
        </div>
      ) : null}

      {errorMessage ? (
        <AlertBanner variant="error" message={errorMessage} />
      ) : null}

      {/* Grilla de productos */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <ProductCardSkeleton key={index} />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="space-y-4 rounded-2xl border border-zinc-200 bg-[#fafaf9] px-6 py-16 text-center">
          <p className="text-base font-medium text-zinc-950">
            No encontramos productos con estos filtros.
          </p>
          <p className="mx-auto max-w-sm text-xs text-zinc-500">
            Prueba quitando algún filtro o buscando por otro término.
          </p>
          {hasActiveFilters ? (
            <div>
              <Button
                label="Ver todos los productos"
                variant="primary"
                size="md"
                onClick={clearAllFilters}
              />
            </div>
          ) : null}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 md:grid-cols-3 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          {pagination.totalPages > 1 ? (
            <div className="flex justify-center border-t border-zinc-200/80 pt-8">
              <Pagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                onChange={(nextPage) =>
                  updateParam('page', String(nextPage), false)
                }
                size="md"
                label="Paginación del catálogo"
              />
            </div>
          ) : null}
        </>
      )}

      {/* BottomSheet de filtros para móvil (Meta Astryx) */}
      <BottomSheet
        label="Filtrar y ordenar catálogo"
        isOpen={isFilterSheetOpen}
        onOpenChange={setIsFilterSheetOpen}
        padding={5}
      >
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-zinc-950">
              Filtrar y ordenar
            </h2>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-xs font-medium text-zinc-500 underline"
              >
                Limpiar
              </button>
            ) : null}
          </div>

          <Divider />

          <Selector
            label="Ordenar por"
            size="lg"
            width="100%"
            options={SORT_OPTIONS}
            value={sort}
            onChange={(val) =>
              updateParam('sort', val === 'newest' ? null : val)
            }
          />

          <Switch
            label="Mostrar solo productos en oferta"
            value={onSaleOnly}
            onChange={(checked) =>
              updateParam('onSale', checked ? 'true' : null)
            }
            labelPosition="start"
            labelSpacing="spread"
            width="100%"
          />

          <div className="pt-2">
            <Button
              label={`Ver ${pagination.total} producto${pagination.total === 1 ? '' : 's'}`}
              variant="primary"
              size="lg"
              width="100%"
              onClick={() => setIsFilterSheetOpen(false)}
            />
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
