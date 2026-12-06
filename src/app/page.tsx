import {
  Users,
  CalendarDays,
  Heart,
  IdCard,
  HandHelping,
  Sparkles,
  Sun,
  Flame,
  Flower2,
  Moon,
  Star,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import { Button, SectionHeading, FeatureCard, PujaCategoryCard } from "@/components/ui";

/* ------------------------------------------------------------------ */
/* Page data                                                           */
/* ------------------------------------------------------------------ */

const pujaCategories = [
  {
    name: "Durga Puja",
    description: "Organize Sharadiya Durga Puja with pandal, membership, and cultural events.",
    icon: <Flame size={24} aria-hidden="true" />,
    gradient: "bg-gradient-to-br from-maroon-800 to-maroon-900",
  },
  {
    name: "Saraswati Puja",
    description: "Coordinate Basant Panchami celebrations, book offerings, and student gatherings.",
    icon: <Flower2 size={24} aria-hidden="true" />,
    gradient: "bg-gradient-to-br from-amber-700 to-amber-900",
  },
  {
    name: "Ganesh Puja",
    description: "Plan Ganesh Chaturthi with idol procurement, immersion logistics, and prasad.",
    icon: <Sun size={24} aria-hidden="true" />,
    gradient: "bg-gradient-to-br from-orange-700 to-orange-900",
  },
  {
    name: "Kali Puja",
    description: "Manage Kali Puja and Diwali night celebrations with safety and volunteer coordination.",
    icon: <Moon size={24} aria-hidden="true" />,
    gradient: "bg-gradient-to-br from-indigo-800 to-indigo-950",
  },
  {
    name: "Lakshmi Puja",
    description: "Organize Lakshmi Puja with community gatherings, alpona, and evening prayers.",
    icon: <Star size={24} aria-hidden="true" />,
    gradient: "bg-gradient-to-br from-yellow-700 to-amber-800",
  },
  {
    name: "Custom Festivals",
    description: "Create and manage any regional or community festival with full customization.",
    icon: <Sparkles size={24} aria-hidden="true" />,
    gradient: "bg-gradient-to-br from-teal-700 to-teal-900",
  },
] as const;

const features = [
  {
    title: "Membership Management",
    description:
      "Register members, track subscriptions, and manage committee roles with an organized member directory.",
    icon: <Users size={24} aria-hidden="true" />,
  },
  {
    title: "Digital ID Cards",
    description:
      "Issue verifiable digital identity cards for members, volunteers, and committee officials.",
    icon: <IdCard size={24} aria-hidden="true" />,
  },
  {
    title: "Volunteer Coordination",
    description:
      "Recruit, assign, and schedule volunteers for setup, decoration, security, and cultural programs.",
    icon: <HandHelping size={24} aria-hidden="true" />,
  },
  {
    title: "Event Scheduling",
    description:
      "Create detailed schedules for rituals, cultural programs, processions, and community gatherings.",
    icon: <CalendarDays size={24} aria-hidden="true" />,
  },
  {
    title: "Donation Tracking",
    description:
      "Accept and track donations transparently with receipts and contribution history for every donor.",
    icon: <Heart size={24} aria-hidden="true" />,
  },
] as const;

const workflowSteps = [
  {
    step: 1,
    title: "Create Your Committee",
    description: "Register your Puja committee and invite founding members to join.",
  },
  {
    step: 2,
    title: "Set Up Your Festival",
    description: "Choose your Puja type, set dates, and configure membership and volunteer needs.",
  },
  {
    step: 3,
    title: "Grow Your Community",
    description: "Add members, recruit volunteers, accept donations, and publish your event schedule.",
  },
] as const;

/* ------------------------------------------------------------------ */
/* Page component                                                      */
/* ------------------------------------------------------------------ */

export default function HomePage() {
  return (
    <>
      {/* ============================================================ */}
      {/* HERO SECTION                                                 */}
      {/* ============================================================ */}
      <section className="gradient-hero relative overflow-hidden" aria-label="Hero">
        {/* Decorative background elements */}
        <div className="absolute inset-0" aria-hidden="true">
          <div className="absolute -top-24 -right-24 h-96 w-96 rounded-full bg-gold-500/10 blur-3xl" />
          <div className="absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-gold-400/5 blur-3xl" />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[600px] w-[600px] rounded-full bg-maroon-700/20 blur-3xl" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 py-24 sm:px-6 sm:py-32 lg:px-8 lg:py-40">
          <div className="mx-auto max-w-3xl text-center">
            {/* Badge */}
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-gold-500/30 bg-gold-500/10 px-4 py-1.5 text-sm font-medium text-gold-300">
              <Sparkles size={14} className="animate-shimmer" aria-hidden="true" />
              Universal Puja Management Platform
            </div>

            <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
              One Platform.{" "}
              <span className="bg-gradient-to-r from-gold-300 to-gold-500 bg-clip-text text-transparent">
                Every Puja.
              </span>{" "}
              Every Community.
            </h1>

            <p className="mt-6 text-lg leading-relaxed text-maroon-200 sm:text-xl">
              PujaSphere helps Puja committees and festival communities manage
              memberships, volunteers, events, donations, and digital ID cards
              — all in one modern, organized platform.
            </p>

            {/* CTA buttons */}
            <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
              <Button size="lg" href="/register">
                Join a Committee
                <ArrowRight size={18} aria-hidden="true" />
              </Button>
              <Button variant="secondary" size="lg" href="#pujas">
                Explore Pujas
              </Button>
            </div>
          </div>
        </div>

        {/* Bottom wave divider */}
        <div className="absolute bottom-0 left-0 right-0" aria-hidden="true">
          <svg
            viewBox="0 0 1440 80"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-full text-cream-50"
            preserveAspectRatio="none"
          >
            <path
              d="M0 40C240 80 480 0 720 40C960 80 1200 0 1440 40V80H0V40Z"
              fill="currentColor"
            />
          </svg>
        </div>
      </section>

      {/* ============================================================ */}
      {/* PUJA CATEGORIES                                              */}
      {/* ============================================================ */}
      <section
        id="pujas"
        className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8"
        aria-labelledby="pujas-heading"
      >
        <SectionHeading
          title="Supported Pujas &amp; Festivals"
          subtitle="PujaSphere supports committees of every tradition. Choose your Puja or create a custom festival."
        />
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {pujaCategories.map((category) => (
            <PujaCategoryCard
              key={category.name}
              icon={category.icon}
              name={category.name}
              description={category.description}
              gradient={category.gradient}
            />
          ))}
        </div>
      </section>

      {/* ============================================================ */}
      {/* FEATURES                                                     */}
      {/* ============================================================ */}
      <section
        id="features"
        className="bg-gradient-to-b from-cream-50 to-cream-100 py-20"
        aria-labelledby="features-heading"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            title="Everything Your Committee Needs"
            subtitle="From first meeting to final visarjan — manage every aspect of your Puja in one place."
          />
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <FeatureCard
                key={feature.title}
                icon={feature.icon}
                title={feature.title}
                description={feature.description}
              />
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* HOW IT WORKS                                                 */}
      {/* ============================================================ */}
      <section
        id="how-it-works"
        className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8"
        aria-labelledby="how-it-works-heading"
      >
        <SectionHeading
          title="How It Works"
          subtitle="Get your Puja committee online in three simple steps."
        />
        <div className="mt-12 grid gap-8 sm:grid-cols-3">
          {workflowSteps.map((step) => (
            <div key={step.step} className="text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-maroon-700 to-maroon-800 text-xl font-bold text-white shadow-lg">
                {step.step}
              </div>
              <h3 className="text-lg font-semibold text-maroon-900">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-maroon-600">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ============================================================ */}
      {/* CTA / JOIN SECTION                                           */}
      {/* ============================================================ */}
      <section
        id="join"
        className="gradient-hero relative overflow-hidden"
        aria-label="Call to action"
      >
        <div className="absolute inset-0" aria-hidden="true">
          <div className="absolute -top-16 -right-16 h-64 w-64 rounded-full bg-gold-500/10 blur-3xl" />
        </div>
        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold text-white sm:text-4xl">
              Ready to Organize Your Puja?
            </h2>
            <p className="mt-4 text-lg text-maroon-200">
              Join PujaSphere and bring your community together with modern
              tools built for every tradition.
            </p>
            <ul className="mt-6 inline-flex flex-col gap-2 text-left text-sm text-maroon-200">
              <li className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-gold-400 shrink-0" aria-hidden="true" />
                Free to get started — no credit card required
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-gold-400 shrink-0" aria-hidden="true" />
                Works for committees of any size
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-gold-400 shrink-0" aria-hidden="true" />
                Supports Durga Puja, Ganesh Puja, and many more
              </li>
            </ul>
            <div className="mt-8">
              <Button
                size="lg"
                className="bg-gradient-to-r from-gold-500 to-gold-600 text-maroon-950 hover:from-gold-400 hover:to-gold-500 shadow-xl"
                href="/register"
              >
                Get Started for Free
                <ArrowRight size={18} aria-hidden="true" />
              </Button>
            </div>
            <p className="mt-4 text-xs text-maroon-400">
              Registration is open for committee applicants, volunteers, and donors.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
