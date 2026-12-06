"use client";

import type { RegistrationCategory } from "@/types";
import { Users, HandHelping, Heart, CheckCircle2 } from "lucide-react";

interface CategoryOption {
  id: RegistrationCategory;
  title: string;
  badge: string;
  description: string;
  disclaimer: string;
  icon: typeof Users;
}

const categories: CategoryOption[] = [
  {
    id: "COMMITTEE_MEMBER",
    title: "Committee Member",
    badge: "Applicant",
    description: "Apply to participate in festival planning, cultural programs, and committee initiatives.",
    disclaimer: "Note: Official committee membership and administrative roles are subject to committee review and approval.",
    icon: Users,
  },
  {
    id: "VOLUNTEER",
    title: "Volunteer",
    badge: "Applicant",
    description: "Register to support pandal setup, event operations, crowd management, and cultural assistance.",
    disclaimer: "Note: Volunteer participation may require later orientation and committee review.",
    icon: HandHelping,
  },
  {
    id: "DONOR",
    title: "Donor",
    badge: "Account",
    description: "Create an account to track your future festival contributions, receive receipts, and stay updated.",
    disclaimer: "Note: Registration does not initiate or require a donation at this time.",
    icon: Heart,
  },
];

interface CategorySelectorProps {
  selected: RegistrationCategory;
  onChange: (category: RegistrationCategory) => void;
  disabled?: boolean;
}

export function CategorySelector({
  selected,
  onChange,
  disabled = false,
}: CategorySelectorProps) {
  return (
    <div className="space-y-3" role="radiogroup" aria-label="Registration Category">
      <label className="block text-sm font-semibold text-maroon-900">
        Select Registration Category <span className="text-maroon-600">*</span>
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        {categories.map((cat) => {
          const isSelected = selected === cat.id;
          const Icon = cat.icon;

          return (
            <button
              key={cat.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={disabled}
              onClick={() => onChange(cat.id)}
              className={`relative flex flex-col justify-between rounded-xl border p-4 text-left transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon-700 ${
                isSelected
                  ? "border-maroon-700 bg-maroon-50/60 shadow-md ring-2 ring-maroon-700/20"
                  : "border-gold-200 bg-white hover:border-gold-300 hover:bg-gold-50/30"
              } ${disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                      isSelected
                        ? "bg-maroon-700 text-white"
                        : "bg-gold-100 text-maroon-700"
                    }`}
                  >
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  {isSelected && (
                    <CheckCircle2
                      size={20}
                      className="text-maroon-700"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <div className="mt-3">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-maroon-900">{cat.title}</span>
                    <span className="rounded-full bg-gold-100 px-2 py-0.5 text-[10px] font-semibold text-maroon-800">
                      {cat.badge}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-maroon-700">
                    {cat.description}
                  </p>
                </div>
              </div>
              <p className="mt-3 border-t border-gold-200/60 pt-2 text-[11px] italic text-maroon-500">
                {cat.disclaimer}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
