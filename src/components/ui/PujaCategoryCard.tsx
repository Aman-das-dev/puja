import type { ReactNode } from "react";

interface PujaCategoryCardProps {
  icon: ReactNode;
  name: string;
  description: string;
  gradient: string;
}

export function PujaCategoryCard({
  icon,
  name,
  description,
  gradient,
}: PujaCategoryCardProps) {
  return (
    <div
      className={`group relative overflow-hidden rounded-xl p-6 text-white shadow-lg transition-all duration-200 hover:shadow-xl hover:-translate-y-1 ${gradient}`}
    >
      {/* Decorative overlay */}
      <div
        className="absolute inset-0 bg-white/5 opacity-0 transition-opacity group-hover:opacity-100"
        aria-hidden="true"
      />
      <div className="relative">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white/20">
          {icon}
        </div>
        <h3 className="text-lg font-bold">{name}</h3>
        <p className="mt-1 text-sm leading-relaxed text-white/85">
          {description}
        </p>
      </div>
    </div>
  );
}
