import type { ReactNode } from "react";

interface FeatureCardProps {
  icon: ReactNode;
  title: string;
  description: string;
}

export function FeatureCard({ icon, title, description }: FeatureCardProps) {
  return (
    <div className="group rounded-xl border border-gold-200 bg-white p-6 shadow-sm transition-all duration-200 hover:shadow-md hover:border-gold-400 hover:-translate-y-0.5">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-gradient-to-br from-maroon-100 to-gold-100 text-maroon-700 transition-colors group-hover:from-maroon-200 group-hover:to-gold-200">
        {icon}
      </div>
      <h3 className="text-lg font-semibold text-maroon-900">{title}</h3>
      <p className="mt-2 text-sm leading-relaxed text-maroon-600">
        {description}
      </p>
    </div>
  );
}
