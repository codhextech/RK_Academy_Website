'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import Image from 'next/image';
import {
  Star,
  CheckCircle2,
  X,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  FileCheck,
  Maximize2,
  Languages,
  ShieldCheck,
} from 'lucide-react';
import { ACADEMY_INFO } from '@/lib/constants';
import { INITIAL_STUDENT_STORIES, StudentStoryItem } from '@/lib/successData';

interface StudentReviewsSectionProps {
  initialStories?: StudentStoryItem[];
}

export default function StudentReviewsSection({ initialStories }: StudentReviewsSectionProps) {
  const [reviews, setReviews] = useState<StudentStoryItem[]>(() =>
    initialStories && initialStories.length > 0 ? initialStories : INITIAL_STUDENT_STORIES
  );

  // Sync state if initialStories prop updates
  useEffect(() => {
    if (initialStories && initialStories.length > 0) {
      setReviews(initialStories);
    }
  }, [initialStories]);

  // Lightbox modal state for viewing full-screen handwritten notes
  const [lightbox, setLightbox] = useState<{
    open: boolean;
    image: string;
    title: string;
    subtitle?: string;
  }>({
    open: false,
    image: '',
    title: '',
  });

  // Tamil translation toggle state (swaps English <-> Tamil in-place so card never overflows)
  const [showTamil, setShowTamil] = useState<Record<string, boolean>>({});
  const toggleTamil = (id: string) => {
    setShowTamil((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Center-focus coverflow carousel states
  const touchStartXRef = useRef<number | null>(null);
  const [isAutoScrolling, setIsAutoScrolling] = useState(true);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);

  const totalReviews = reviews.length;

  const goToNext = useCallback(() => {
    if (totalReviews <= 1) return;
    setActiveSlideIndex((prev) => (prev + 1) % totalReviews);
  }, [totalReviews]);

  const goToPrev = useCallback(() => {
    if (totalReviews <= 1) return;
    setActiveSlideIndex((prev) => (prev - 1 + totalReviews) % totalReviews);
  }, [totalReviews]);

  const scrollToIndex = (index: number) => {
    if (totalReviews === 0) return;
    setActiveSlideIndex(((index % totalReviews) + totalReviews) % totalReviews);
  };

  // Auto-move center spotlight every 3.5 seconds
  useEffect(() => {
    if (!isAutoScrolling || lightbox.open || totalReviews <= 1) return;

    const interval = setInterval(() => {
      goToNext();
    }, 3500);

    return () => clearInterval(interval);
  }, [isAutoScrolling, lightbox.open, totalReviews, goToNext]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
    setIsAutoScrolling(false);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const diff = touchStartXRef.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 45) {
      if (diff > 0) goToNext();
      else goToPrev();
    }
    touchStartXRef.current = null;
    setIsAutoScrolling(true);
  };

  return (
    <section
      className="py-10 md:py-16 bg-white border-t border-slate-100 relative overflow-hidden"
      id="reviews"
    >
      <div className="site-container">
        {/* Top Section Header (Clean Heading + Action Buttons) */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 md:mb-10 text-center md:text-left">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-[#0A3663]">
            What Our <span className="text-[#0070A8]">Students Say</span>
          </h2>

          {/* Action Buttons */}
          <div className="flex items-center justify-center md:justify-end gap-3 flex-wrap">
            <a
              href={ACADEMY_INFO.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-[#0A3663] border border-slate-200 px-3.5 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-colors"
            >
              <ExternalLink className="w-4 h-4 text-[#0098DA]" />
              <span>Find us on Google Maps</span>
            </a>
          </div>
        </div>

        {/* 5-Card Stepped-Back Center-Focus Auto-Moving Carousel */}
        <div
          className="relative group/reviews py-4 sm:py-6"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {/* Left Arrow Button */}
          <button
            type="button"
            onClick={goToPrev}
            aria-label="Previous review"
            className="flex absolute left-0 sm:left-2 lg:left-3 top-1/2 -translate-y-1/2 z-40 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/95 hover:bg-[#0A3663] text-[#0A3663] hover:text-white border border-slate-200 shadow-lg items-center justify-center hover:scale-110 active:scale-95 transition-all duration-200 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.5]" />
          </button>

          {/* 3D Layered Stage: Center Card Front + 2 Stepped-Back Cards Left & 2 Stepped-Back Cards Right */}
          <div className="relative mx-auto w-full min-h-[395px] sm:min-h-[415px] flex items-center justify-center overflow-x-clip">
            {reviews.map((rev, idx) => {
              let offset = idx - activeSlideIndex;
              if (offset > Math.floor(totalReviews / 2)) offset -= totalReviews;
              if (offset < -Math.floor(totalReviews / 2)) offset += totalReviews;

              // Render center card + 2 visible stepped-back cards each side + 1 hidden buffer for smooth entry/exit
              if (Math.abs(offset) > 3) return null;

              const isCenter = offset === 0;
              const isInnerSide = offset === -1 || offset === 1;
              const isOuterSide = offset === -2 || offset === 2;
              const isClickableSide = isInnerSide || isOuterSide;

              const initialLetter = rev.name ? rev.name.charAt(0).toUpperCase() : 'S';
              const isTamilOpen = Boolean(showTamil[rev.id]) && isCenter && Boolean(rev.originalTamil);

              let positionStyle: React.CSSProperties;
              if (isCenter) {
                positionStyle = {
                  transform: 'translateX(0%) scale(1)',
                  opacity: 1,
                  zIndex: 30,
                };
              } else if (offset === -1) {
                positionStyle = {
                  transform: 'translateX(-64%) scale(0.88)',
                  opacity: 0.78,
                  zIndex: 20,
                };
              } else if (offset === 1) {
                positionStyle = {
                  transform: 'translateX(64%) scale(0.88)',
                  opacity: 0.78,
                  zIndex: 20,
                };
              } else if (offset === -2) {
                positionStyle = {
                  transform: 'translateX(-114%) scale(0.76)',
                  opacity: 0.45,
                  zIndex: 10,
                };
              } else if (offset === 2) {
                positionStyle = {
                  transform: 'translateX(114%) scale(0.76)',
                  opacity: 0.45,
                  zIndex: 10,
                };
              } else if (offset < -2) {
                positionStyle = {
                  transform: 'translateX(-150%) scale(0.65)',
                  opacity: 0,
                  zIndex: 5,
                  pointerEvents: 'none',
                };
              } else {
                positionStyle = {
                  transform: 'translateX(150%) scale(0.65)',
                  opacity: 0,
                  zIndex: 5,
                  pointerEvents: 'none',
                };
              }

              return (
                <div
                  key={rev.id}
                  onClick={() => {
                    if (isClickableSide) scrollToIndex(idx);
                  }}
                  onMouseEnter={() => {
                    if (isCenter) setIsAutoScrolling(false);
                  }}
                  onMouseLeave={() => {
                    if (isCenter) setIsAutoScrolling(true);
                  }}
                  style={positionStyle}
                  className={`absolute w-[90%] sm:w-[70%] md:w-[50%] lg:w-[40%] xl:w-[34%] rounded-3xl p-5 sm:p-6 flex flex-col justify-between transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isCenter
                      ? 'bg-white border-2 border-[#0098DA]/40 shadow-[0_22px_55px_rgba(10,54,99,0.16)]'
                      : isInnerSide
                      ? 'hidden md:flex bg-slate-50/95 border border-slate-200/90 shadow-md cursor-pointer hover:opacity-90'
                      : isOuterSide
                      ? 'hidden xl:flex bg-slate-50/90 border border-slate-200/80 shadow-sm cursor-pointer hover:opacity-70'
                      : 'hidden xl:flex bg-slate-50 border border-slate-200'
                  }`}
                >
                  <div className="space-y-3.5">
                    {/* Header with Avatar, Masked Name & Badge */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative w-11 h-11 rounded-full overflow-hidden border-2 border-[#0098DA] shrink-0 bg-gradient-to-br from-[#0A3663] to-[#0098DA] flex items-center justify-center text-white font-extrabold text-sm shadow-xs">
                          <span>{initialLetter}</span>
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h3 className="font-extrabold text-[#0A3663] text-sm sm:text-base leading-tight truncate">
                              {rev.name}
                            </h3>
                            {rev.verified !== false && (
                              <span title="Verified Student Review">
                                <CheckCircle2 className="w-4 h-4 text-[#0098DA] shrink-0" />
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-600 truncate">{rev.course}</p>
                        </div>
                      </div>

                      <span className="bg-[#0A3663] text-white text-[11px] font-extrabold px-2.5 py-1 rounded-lg shrink-0 shadow-2xs">
                        {rev.overallScore || '5.0 ★ Verified'}
                      </span>
                    </div>

                    {/* Destination & Date tag */}
                    <div className="bg-sky-100/60 rounded-lg px-3 py-1.5 flex items-center justify-between text-[11px] text-[#0A3663] font-semibold">
                      <span className="truncate pr-2">{rev.destination || 'RK International Academy'}</span>
                      <span className="text-slate-700 font-medium shrink-0">{rev.date || 'Verified'}</span>
                    </div>

                    {/* Star Rating */}
                    <div className="flex items-center gap-1.5">
                      <div className="flex gap-1 text-amber-500">
                        {[...Array(rev.rating || 5)].map((_, i) => (
                          <Star key={i} className="w-3.5 h-3.5 fill-current" />
                        ))}
                      </div>
                      <span className="text-[11px] font-bold text-slate-600">5.0 / 5.0</span>
                    </div>

                    {/* Review Comment: Swaps cleanly in-place between English & Original Tamil */}
                    {isTamilOpen ? (
                      <div className="p-3 bg-sky-50/70 border border-sky-200/80 rounded-xl text-xs sm:text-[13px] text-slate-800 leading-relaxed max-h-[120px] overflow-y-auto">
                        <span className="text-[10px] font-bold text-[#006699] block mb-1 uppercase tracking-wider">
                          Original Handwritten Note (தமிழ்):
                        </span>
                        <p className="italic">&ldquo;{rev.originalTamil}&rdquo;</p>
                      </div>
                    ) : (
                      <p className="text-xs sm:text-sm text-slate-700 leading-relaxed font-normal italic line-clamp-4">
                        &ldquo;{rev.comment}&rdquo;
                      </p>
                    )}

                    {/* Tamil / English In-Place Toggle */}
                    {rev.originalTamil && (
                      <div className="pt-1 border-t border-slate-200/60">
                        <button
                          type="button"
                          onClick={(e) => {
                            if (!isCenter) return;
                            e.stopPropagation();
                            toggleTamil(rev.id);
                          }}
                          className="text-[11px] font-bold text-[#006699] hover:text-[#0A3663] inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Languages className="w-3.5 h-3.5" />
                          <span>{isTamilOpen ? 'View English Translation' : 'View Original Tamil (தமிழ்)'}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Bottom: Inspect Handwritten Note Button */}
                  <div className="pt-3.5 border-t border-slate-200/70 mt-4 flex items-center justify-between gap-2">
                    {rev.handwrittenImage ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          if (!isCenter) return;
                          e.stopPropagation();
                          setLightbox({
                            open: true,
                            image: rev.handwrittenImage!,
                            title: `Handwritten Feedback - ${rev.name}`,
                            subtitle: `${rev.course} • Verified Handwritten Student Note`,
                          });
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#006699] hover:text-[#0A3663] bg-sky-50 hover:bg-sky-100 border border-sky-200/80 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer group/btn"
                        title="Click to view original handwritten note full-screen"
                      >
                        <FileCheck className="w-3.5 h-3.5 text-[#006699]" />
                        <span>Inspect Note</span>
                        <Maximize2 className="w-3 h-3 text-slate-500 group-hover/btn:text-[#006699]" />
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-500">Verified Alumni</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Arrow Button */}
          <button
            type="button"
            onClick={goToNext}
            aria-label="Next review"
            className="flex absolute right-0 sm:right-2 lg:right-3 top-1/2 -translate-y-1/2 z-40 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/95 hover:bg-[#0A3663] text-[#0A3663] hover:text-white border border-slate-200 shadow-lg items-center justify-center hover:scale-110 active:scale-95 transition-all duration-200 cursor-pointer"
          >
            <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.5]" />
          </button>
        </div>

        {/* Carousel Slide Indicators / Dots */}
        <div className="flex items-center justify-center gap-0.5 mt-3 sm:mt-4">
          {reviews.slice(0, Math.min(reviews.length, 12)).map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => scrollToIndex(idx)}
              aria-label={`Go to review slide ${idx + 1}`}
              className="min-w-[26px] min-h-[26px] inline-flex items-center justify-center cursor-pointer"
            >
              <span
                className={`block h-2 rounded-full transition-all duration-300 ${
                  activeSlideIndex % Math.min(reviews.length, 12) === idx
                    ? 'w-7 bg-[#0070A8]'
                    : 'w-2 bg-slate-300 hover:bg-slate-400'
                }`}
              />
            </button>
          ))}
        </div>
      </div>

      {/* FULL-SCREEN LIGHTBOX MODAL FOR HANDWRITTEN REVIEWS */}
      {lightbox.open && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/85 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setLightbox({ open: false, image: '', title: '' })}
        >
          <div
            className="relative w-full max-w-4xl bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-4 sm:p-5 flex items-center justify-between border-b border-white/10 bg-slate-900/90 text-white">
              <div>
                <h3 className="text-base sm:text-lg font-bold">{lightbox.title}</h3>
                {lightbox.subtitle && (
                  <p className="text-xs text-slate-400 mt-0.5">{lightbox.subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLightbox({ open: false, image: '', title: '' })}
                className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Image Display */}
            <div className="relative w-full h-[65vh] sm:h-[70vh] bg-black flex items-center justify-center">
              <Image
                src={lightbox.image}
                alt={lightbox.title}
                fill
                className="object-contain"
                sizes="(max-width: 1200px) 100vw, 1200px"
              />
            </div>

            {/* Modal Footer */}
            <div className="p-3 bg-slate-950 text-center text-xs text-slate-400 border-t border-white/10 flex items-center justify-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0098DA]" />
              <span>Student privacy protected: Student real names and signatures are masked/blurred. Original document on file with RK Academy Kilinochchi.</span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
