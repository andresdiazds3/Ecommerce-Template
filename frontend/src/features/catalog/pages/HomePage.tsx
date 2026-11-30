import { storeConfig } from '@/config/store.config';

/** Página de inicio base del escaparate (se ampliará en HU-10 con hero y catálogo). */
export function HomePage() {
  return (
    <section className="mx-auto max-w-2xl py-12 text-center">
      <p className="text-xs font-semibold tracking-widest text-blue-600 uppercase">
        Horizon Commerce Core
      </p>
      <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
        {storeConfig.storeName}
      </h1>
      <p className="mt-4 text-base text-slate-600">
        Base técnica inicializada correctamente. Lista para conectar el catálogo, carrito y pasarela de pagos.
      </p>
    </section>
  );
}
