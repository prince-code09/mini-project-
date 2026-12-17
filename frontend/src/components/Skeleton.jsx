import { useEffect, useState } from 'react';

export function useDelayedLoading(loading, delayMs = 120) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!loading) {
      setShow(false);
      return;
    }
    const timer = setTimeout(() => setShow(true), delayMs);
    return () => clearTimeout(timer);
  }, [loading, delayMs]);

  return loading && show;
}

export function SkeletonBox({ className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={`rounded-lg bg-slate-200 animate-pulse motion-reduce:animate-none ${className}`}
    />
  );
}

export function ProductCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="aspect-square w-full bg-slate-200 animate-pulse motion-reduce:animate-none" />
      <div className="flex flex-1 flex-col p-2.5 lg:p-4 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1.5 flex-1">
            <SkeletonBox className="h-3 w-16" />
            <SkeletonBox className="h-4 w-24" />
          </div>
          <div className="space-y-1 text-right">
            <SkeletonBox className="h-5 w-10 ml-auto" />
            <SkeletonBox className="h-2.5 w-8 ml-auto" />
          </div>
        </div>
        <div className="flex justify-between pt-1">
          <SkeletonBox className="h-3 w-16" />
          <SkeletonBox className="h-3 w-14" />
        </div>
        <div className="flex flex-col lg:flex-row gap-2 pt-2 border-t border-slate-100">
          <SkeletonBox className="h-9 lg:w-24 rounded-lg" />
          <SkeletonBox className="h-9 flex-1 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 4 }) {
  return (
    <div
      aria-hidden="true"
      className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4 lg:gap-6"
    >
      {Array.from({ length: count }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function ProductDetailSkeleton() {
  return (
    <div aria-hidden="true" className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <SkeletonBox className="h-4 w-36 mb-6" />
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="aspect-square rounded-2xl bg-slate-200 animate-pulse motion-reduce:animate-none" />
        <div className="flex flex-col justify-between space-y-6 py-2">
          <div className="space-y-3">
            <SkeletonBox className="h-5 w-28 rounded-full" />
            <SkeletonBox className="h-8 w-48" />
            <SkeletonBox className="h-4 w-full" />
            <SkeletonBox className="h-8 w-32 mt-4" />
          </div>
          <div className="space-y-3">
            <SkeletonBox className="h-12 w-full rounded-xl" />
            <SkeletonBox className="h-12 w-full rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function OrderListSkeleton({ count = 2 }) {
  return (
    <div aria-hidden="true" className="space-y-4">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="h-44 rounded-2xl border border-slate-200 bg-slate-200 animate-pulse motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}
