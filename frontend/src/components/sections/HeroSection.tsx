'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight,
  Laptop,
  Sparkles,
} from 'lucide-react';
import WhatsAppIcon from '@/components/common/WhatsAppIcon';
import { ACADEMY_INFO, R2_PUBLIC_BASE } from '@/lib/constants';

interface HeroSectionProps {
  watermarkUrl?: string;
  heroClassroomUrl?: string;
  whatsappNumber?: string;
}

const ROTATING_TRACKS = [
  'IELTS Academic & UKVI',
  'PTE Academic, General & Core',
  'Fluent Spoken English',
  'Cambridge & IT Diplomas',
];

const HERO_SLIDES = [
  {
    src: `${R2_PUBLIC_BASE}/uploads/event-interactive-lecture-workshop.jpg`,
    alt: 'Interactive IELTS & English Strategy Seminar at RK International Language Academy',
    caption: 'Interactive IELTS & Strategy Seminar',
    tag: 'Kilinochchi Campus',
  },
  {
    src: `${R2_PUBLIC_BASE}/uploads/event-ielts-academy-uniform-batch.jpg`,
    alt: 'RK International Language Academy IELTS Batch in Official Uniforms',
    caption: 'Official RK Academy IELTS Batch',
    tag: 'Kilinochchi Campus',
  },
  {
    src: `${R2_PUBLIC_BASE}/uploads/event-mock-exam-practice-session.jpg`,
    alt: 'Supervised IELTS & PTE Mock Exam Practice Hall at RK Academy',
    caption: 'Supervised Mock Exam & Writing Hall',
    tag: 'Real Exam Simulation',
  },
  {
    src: `${R2_PUBLIC_BASE}/uploads/event-teachers-day-2026.jpg`,
    alt: 'RK Academy Students and Lecturers Community Celebration',
    caption: 'Supportive Academy Community',
    tag: 'Kilinochchi & Live Online',
  },
  {
    src: `${R2_PUBLIC_BASE}/uploads/event-group-study-classroom-session.jpg`,
    alt: 'Small-Group English Study Session at RK International Language Academy',
    caption: 'Small-Group Speaking & Writing Lab',
    tag: 'Personalized Coaching',
  },
];

const COURSE_TAGS = [
  { name: 'IELTS Academic', href: '/ielts-courses/academic' },
  { name: 'IELTS General', href: '/ielts-courses/general-training' },
  { name: 'PTE Academic, General & Core', href: '/ielts-courses/pte-academic' },
  { name: 'IELTS Life Skills (A1/B1)', href: '/ielts-courses/academic#ielts-life-skills' },
  { name: 'Spoken English', href: '/ielts-courses/basic-diploma-english' },
];

export default function HeroSection({
  whatsappNumber = ACADEMY_INFO.whatsappNumber,
}: HeroSectionProps) {
  const [wordIndex, setWordIndex] = useState(0);
  const [slideIndex, setSlideIndex] = useState(0);
  const [mountExtraSlides, setMountExtraSlides] = useState(false);

  // Rotate headline keyword every 3.2s
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => {
      setWordIndex((prev) => (prev + 1) % ROTATING_TRACKS.length);
    }, 3200);
    return () => clearInterval(timer);
  }, []);

  // Defer mounting slides 2-5 until after initial LCP paint so slide 0 loads at full speed
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const deferTimer = setTimeout(() => {
      setMountExtraSlides(true);
    }, 2800);
    return () => clearTimeout(deferTimer);
  }, []);

  // Auto-advance full background hero photo smoothly every 5s
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => {
      setMountExtraSlides(true);
      setSlideIndex((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    'Hi RK International Language Academy, I would like a free consultation on IELTS / PTE / English courses.'
  )}`;

  return (
    <section className="relative overflow-hidden bg-[#061A33] border-b border-slate-800/80 min-h-[100svh] lg:h-[100svh] lg:min-h-[600px] lg:max-h-[880px] flex items-center pt-22 sm:pt-24 lg:pt-22 pb-6 sm:pb-8">
      {/* ============================================================== */}
      {/* FULL-BLEED SMOOTH AUTO-CHANGING SINGLE BACKGROUND PHOTO        */}
      {/* ============================================================== */}
      <div className="absolute inset-0 z-0 overflow-hidden bg-[#061A33]">
        {HERO_SLIDES.map((slide, idx) => {
          if (idx > 0 && !mountExtraSlides) return null;
          const isActive = idx === slideIndex;
          return (
            <div
              key={slide.src}
              className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                }`}
            >
              <Image
                src={slide.src}
                alt={slide.alt}
                fill
                priority={idx === 0}
                fetchPriority={idx === 0 ? 'high' : 'low'}
                quality={80}
                sizes="100vw"
                className={`object-cover object-center lg:object-[65%_center] ${isActive ? 'animate-rk-ken-burns' : ''
                  }`}
              />
            </div>
          );
        })}
      </div>

      {/* ============================================================== */}
      {/* DIRECTIONAL BLUR + CLEAN BLACK OVERLAY + SUBTLE SQUARE GRID    */}
      {/* Left side softly blurred + sleek black tint across full image  */}
      {/* ============================================================== */}

      {/* Mobile / Tablet clean black overlay with subtle blur */}
      <div
        aria-hidden="true"
        className="lg:hidden pointer-events-none absolute inset-0 z-10 bg-black/60 backdrop-blur-[3px]"
      />

      {/* Desktop Left-Side Directional Blur (fades smoothly to 0% blur on the right) */}
      <div
        aria-hidden="true"
        className="hidden lg:block pointer-events-none absolute inset-0 z-10 backdrop-blur-[10px]"
        style={{
          maskImage:
            'linear-gradient(to right, black 0%, black 38%, rgba(0,0,0,0.55) 49%, transparent 60%)',
          WebkitMaskImage:
            'linear-gradient(to right, black 0%, black 38%, rgba(0,0,0,0.55) 49%, transparent 60%)',
        }}
      />

      {/* Desktop clean black overlay (richer black behind text on left, sleek black tint across right) */}
      <div
        aria-hidden="true"
        className="hidden lg:block pointer-events-none absolute inset-0 z-10"
        style={{
          background:
            'linear-gradient(to right, rgba(0, 0, 0, 0.80) 0%, rgba(0, 0, 0, 0.65) 42%, rgba(0, 0, 0, 0.48) 72%, rgba(0, 0, 0, 0.40) 100%)',
        }}
      />

      {/* Subtle Top Black Gradient so floating navbar sits cleanly */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/50 to-transparent z-10"
      />

      {/* Subtle Translucent Square Grid Lines Overlay (Reference Style) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255, 255, 255, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.06) 1px, transparent 1px)',
          backgroundSize: '56px 56px',
        }}
      />

      {/* ============================================================== */}
      {/* FOREGROUND CONTENT (FITS CLEANLY IN FIRST VIEWPORT)            */}
      {/* ============================================================== */}
      <div className="site-container relative z-20 w-full">
        <div className="max-w-xl lg:max-w-[540px] space-y-4 sm:space-y-5">
          {/* Delivery Mode Pill */}
          <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/20 text-sky-200 text-xs font-bold">
            <Laptop className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
            <span>In-Person &amp; Live Online • Kilinochchi Campus &amp; Zoom</span>
          </div>

          {/* Bold Headline with Animated Rotating Keyword */}
          <div className="space-y-2.5">
            <h1 className="text-3xl sm:text-4xl lg:text-[42px] xl:text-[46px] font-extrabold text-white tracking-tight leading-[1.1] drop-shadow-xs">
              Achieve Band <span className="text-[#38BDF8]">7.5+</span> in
              <span className="block mt-1 min-h-[2.3em] overflow-hidden">
                <span
                  key={wordIndex}
                  className="inline-block animate-rk-word-enter bg-gradient-to-r from-[#38BDF8] via-[#7DD3FC] to-[#0098DA] bg-clip-text text-transparent"
                >
                  {ROTATING_TRACKS[wordIndex]}
                </span>
              </span>
            </h1>

            <p className="text-sm sm:text-[15px] text-slate-200 leading-relaxed max-w-lg">
              Structured exam coaching, computerized mock labs, and personal speaking feedback for{' '}
              <strong className="text-white">UK, Canada, Australia &amp; New Zealand</strong> study and migration pathways — In-Person in Kilinochchi &amp; Live Online.
            </p>
          </div>

          {/* 2 High-Contrast CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-0.5">
            <Link
              href="/register"
              className="group relative overflow-hidden inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-2xl bg-gradient-to-r from-[#0070A8] to-[#0085C7] hover:from-[#005E8E] hover:to-[#0070A8] text-white font-extrabold text-sm shadow-[0_10px_28px_rgba(0,112,168,0.4)] hover:shadow-[0_14px_34px_rgba(0,133,199,0.5)] transition-all duration-300 active:scale-[0.98]"
            >
              {/* Hover Shine Sweep */}
              <span
                aria-hidden="true"
                className="animate-rk-shimmer pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent"
              />
              <Sparkles className="w-4 h-4 text-sky-100 shrink-0" />
              <span>Enroll / Register Now</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-2xl bg-white/12 hover:bg-[#25D366] text-white border border-white/25 hover:border-[#25D366] backdrop-blur-md font-extrabold text-sm shadow-xs hover:shadow-[0_10px_24px_rgba(37,211,102,0.35)] transition-all duration-300 group active:scale-[0.98]"
            >
              <WhatsAppIcon className="w-4 h-4 text-[#25D366] group-hover:text-white transition-colors shrink-0" />
              <span>WhatsApp Free Consultation</span>
            </a>
          </div>

          {/* Quick Course Navigation Pills */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {COURSE_TAGS.map((tag) => (
              <Link
                key={tag.name}
                href={tag.href}
                className="text-[11px] sm:text-xs font-semibold text-slate-100 bg-white/10 hover:bg-[#0098DA] hover:text-white px-3 py-1 rounded-full border border-white/20 hover:border-[#0098DA] backdrop-blur-sm transition-all duration-200"
              >
                {tag.name}
              </Link>
            ))}
          </div>

        </div>
      </div>
    </section>
  );
}
