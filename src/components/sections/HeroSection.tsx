"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import Image, { getImageProps } from "next/image";
import Link from "next/link";
import { ArrowDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { slidesInSeason } from "@/lib/seasonalSlides";
import "./HeroSection.css";

type HeroCta = {
  label: string;
  variant: "primary" | "ghost";
  href: string;
};

type HeroImage = {
  src: string;
  mobileSrc?: string;
  alt: string;
  position: string;
  mobilePosition?: string;
  eyebrow: string;
  tagline: string;
  description: string;
  ctas: HeroCta[];
  durationMs?: number;
  /** Seasonal slides: shown from this moment (ISO, Nairobi offset) ... */
  showFrom?: string;
  /** ... until the end of this moment. Undated slides always show. */
  showUntil?: string;
  /**
   * Where the subject (Deities' faces, the book) sits in `src`, as boxes of
   * "left top right bottom" fractions, comma-separated. Required for any photo of
   * Deities, people or a featured object: the screen guard fails if hero text
   * covers these boxes or the crop cuts them off (docs/RENDERING_RULES.md, R5).
   */
  subject?: string;
  /** The same for `mobileSrc`. */
  mobileSubject?: string;
};


const baseHeroImages: HeroImage[] = [
  {
    src: "/images/hero-kartik-desktop.webp",
    mobileSrc: "/images/hero-kartik-mobile.webp",
    alt: "Radha and Krishna surrounded by flowers and glowing lamps for Kartik",
    position: "center center",
    mobilePosition: "center center",
    eyebrow: "Kartik at ISKCON Nairobi",
    tagline: "Come offer a lamp to Lord Krishna.",
    description: "26 October - 24 November 2026. Lamp offerings daily at 7:30 AM and 7:30 PM.",
    ctas: [
      { href: "/festivals/kartik", label: "Discover Kartik", variant: "primary" },
      { href: "/visit", label: "Plan your visit", variant: "ghost" },
    ],
    durationMs: 10000,
    showUntil: "2026-11-24T23:59:59+03:00",
    subject: "0.63 0.19 0.70 0.37, 0.78 0.26 0.86 0.41",
    mobileSubject: "0.38 0.205 0.50 0.30, 0.60 0.24 0.73 0.335",
  },
  {
    src: "/images/hero-radha-bankebihari-official-raised-desktop.webp",
    mobileSrc: "/images/hero-radha-bankebihari-official-mobile.webp",
    alt: "Sri Sri Radha Bankebihari in blue and gold attire at ISKCON Nairobi",
    position: "center center",
    mobilePosition: "center top",
    subject: "0.27 0.38 0.395 0.61, 0.645 0.565 0.765 0.76",
    mobileSubject: "0.26 0.21 0.39 0.295, 0.64 0.275 0.76 0.365",
    eyebrow: "Sri Sri Radha Bankebihari Temple",
    tagline: "Faith.\u2002Community.\u2002Service.",
    description:
      "Discover Krishna Consciousness in Nairobi through worship, kirtan, prasadam, education, and service.",
    ctas: [
      { href: "/visit", label: "Visit the temple", variant: "ghost" },
      { href: "/donate", label: "Support our mission", variant: "primary" },
    ],
  },
  {
    src: "/images/book-marathon/bhagavad-gita-hero-desktop-composed.webp",
    mobileSrc: "/images/book-marathon/bhagavad-gita-hero-mobile-composed.webp",
    alt: "Bhagavad-gita As It Is displayed inside the temple",
    position: "center center",
    mobilePosition: "center center",
    subject: "0.54 0.14 0.825 0.87",
    mobileSubject: "0.29 0.15 0.75 0.535",
    eyebrow: "Gita Jayanti · Sunday 20 December",
    tagline: "The song of God, for daily life.",
    description:
      "Celebrate with a complete Bhagavad-gita recitation at 10:30 AM, followed by prasadam.",
    ctas: [
      { href: "/learn#gita-jayanti", label: "Join Gita Jayanti", variant: "primary" },
      { href: "/visit", label: "Plan your visit", variant: "ghost" },
    ],
    durationMs: 9000,
    showFrom: "2026-11-25T00:00:00+03:00",
    showUntil: "2026-12-20T23:59:59+03:00",
  },
  {
    // Follows Gita Jayanti and stays all year: the easiest way in for newcomers.
    src: "/images/hero-sunday-kirtan-desktop.webp",
    mobileSrc: "/images/hero-sunday-kirtan-mobile.webp",
    alt: "Devotees raising their hands in kirtan before the altar",
    // Top-aligned to keep the altar whole; right of centre so tablets leave out
    // the singer on the far left instead of cutting through their face.
    position: "60% top",
    mobilePosition: "center top",
    subject: "0.625 0.10 0.715 0.265",
    mobileSubject: "0.525 0.10 0.81 0.26",
    eyebrow: "Every Sunday · 10:00 AM to 2:00 PM",
    tagline: "Kirtan, a talk and a feast.",
    description:
      "Kirtan until noon, then the talk and feast. Sunday School for ages 3 to 18 is from noon to 2:00 PM.",
    ctas: [
      { href: "/visit", label: "Plan your visit", variant: "primary" },
      { href: "/learn#sunday-programme", label: "About Sundays", variant: "ghost" },
    ],
    showFrom: "2026-12-21T00:00:00+03:00",
  },
  {
    src: "/images/hero-ratha-yatra-nairobi-gathering-optimized.webp",
    alt: "Devotees gather for Ratha Yatra in central Nairobi, with the city skyline behind them",
    position: "center 48%",
    mobilePosition: "52% center",
    eyebrow: "Sri Sri Radha Bankebihari Temple",
    tagline: "Faith.\u2002Community.\u2002Service.",
    description:
      "Discover Krishna Consciousness in Nairobi through worship, kirtan, prasadam, education, and service.",
    ctas: [
      { href: "/visit", label: "Visit the temple", variant: "ghost" },
      { href: "/donate", label: "Support our mission", variant: "primary" },
    ],
  },
];

// RR-01: the portrait phone photo is for upright phones and tablets only. A phone
// held sideways (landscape, 520px tall or less) gets the wide photo instead.
const PHONE_PHOTO_MEDIA = "(max-width: 900px) and (orientation: portrait), (max-width: 900px) and (min-height: 520.02px)";

// RR-08: a wide photo on a screen narrower than 16:9 is scaled to the screen's
// height and cropped at the sides, so it renders 16/9 of the height wide.
const WIDE_PHOTO_SIZES = "(max-aspect-ratio: 16/9) 178vh, 100vw";

function HeroPicture({ image, isFirst }: { image: HeroImage; isFirst: boolean }) {
  const style = {
    objectPosition: image.position,
    "--hero-mobile-position": image.mobilePosition ?? image.position,
  } as CSSProperties;
  const className = "hero-bg-image object-cover";
  // Read by the screen guard (tests/e2e/screens.spec.ts, rule R5).
  const subject = {
    "data-subject": image.subject,
    "data-subject-alt": image.mobileSrc ? image.mobileSubject : undefined,
    "data-subject-alt-media": image.mobileSrc && image.mobileSubject ? PHONE_PHOTO_MEDIA : undefined,
  };

  if (!image.mobileSrc) {
    return <Image src={image.src} alt={image.alt} fill sizes={WIDE_PHOTO_SIZES} loading={isFirst ? "eager" : "lazy"} fetchPriority={isFirst ? "high" : "auto"} className={className} style={style} {...subject} />;
  }

  // Art direction: phones get a separately composed hero image.
  const common = { alt: image.alt, fill: true, sizes: "100vw", loading: isFirst ? "eager" : "lazy", fetchPriority: isFirst ? "high" : "auto" } as const;
  const { props: desktop } = getImageProps({ ...common, sizes: WIDE_PHOTO_SIZES, src: image.src });
  const { props: mobile } = getImageProps({ ...common, src: image.mobileSrc });

  return (
    <picture className="contents">
      <source media={PHONE_PHOTO_MEDIA} srcSet={mobile.srcSet} sizes="100vw" />
      <img {...desktop} alt={image.alt} className={className} style={{ ...desktop.style, ...style }} {...subject} />
    </picture>
  );
}

export default function HeroSection({ now }: { now: number }) {
  const [currentImage, setCurrentImage] = useState(0);
  const [copyIndex, setCopyIndex] = useState(0);
  const [copyVisible, setCopyVisible] = useState(true);
  const [paused, setPaused] = useState(false);
  // Only the first slide downloads with the page. Each later slide is fetched
  // shortly before it appears, so a visitor who leaves early never pays for it.
  const [readySlides, setReadySlides] = useState(() => new Set([0]));
  const rotationRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyFrameRef = useRef<number | null>(null);
  const heroRef = useRef<HTMLElement | null>(null);
  const transitionUntilRef = useRef(0);
  const heroImages = useMemo(() => slidesInSeason(baseHeroImages, now), [now]);

  const showSlide = useCallback((index: number) => {
    if (index === currentImage || performance.now() < transitionUntilRef.current) return;
    setReadySlides((ready) => (ready.has(index) ? ready : new Set(ready).add(index)));
    setCurrentImage(index);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setCopyIndex(index);
      return;
    }
    setCopyVisible(false);
    transitionUntilRef.current = performance.now() + 2000;
    if (copyFrameRef.current !== null) cancelAnimationFrame(copyFrameRef.current);
    const matchCopyToPhoto = () => {
      const slides = heroRef.current?.querySelectorAll<HTMLElement>("[data-slide-index]");
      const incoming = slides?.[index];
      if (!slides || !incoming) return;
      const incomingOpacity = Number(getComputedStyle(incoming).opacity);
      const otherOpacity = Math.max(...[...slides].filter((slide) => slide !== incoming).map((slide) => Number(getComputedStyle(slide).opacity)));
      if (incomingOpacity >= otherOpacity) {
        setCopyIndex(index);
        setCopyVisible(true);
        copyFrameRef.current = null;
      } else {
        copyFrameRef.current = requestAnimationFrame(matchCopyToPhoto);
      }
    };
    copyFrameRef.current = requestAnimationFrame(matchCopyToPhoto);
  }, [currentImage]);

  useEffect(() => () => {
    if (copyFrameRef.current !== null) cancelAnimationFrame(copyFrameRef.current);
  }, []);

  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && !connection?.saveData) return;
    const timer = setTimeout(() => setPaused(true), 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (rotationRef.current) clearTimeout(rotationRef.current);
    if (paused) return;

    rotationRef.current = setTimeout(() => {
      showSlide((currentImage + 1) % heroImages.length);
    }, heroImages[currentImage].durationMs ?? 6000);

    return () => {
      if (rotationRef.current) clearTimeout(rotationRef.current);
    };
  }, [currentImage, heroImages, paused, showSlide]);

  useEffect(() => {
    if (paused) return;
    const nextSlide = (currentImage + 1) % heroImages.length;
    const timer = setTimeout(() => {
      setReadySlides((ready) => (ready.has(nextSlide) ? ready : new Set(ready).add(nextSlide)));
    }, 3000);
    return () => clearTimeout(timer);
  }, [currentImage, heroImages.length, paused]);

  const currentHero = heroImages[copyIndex];

  return (
    <section ref={heroRef} data-deity-slide={currentHero.src.includes("hero-radha-bankebihari-official") ? "true" : undefined} data-gita-slide={currentHero.src.includes("bhagavad-gita-hero") ? "true" : undefined} className="home-hero relative w-full h-[88svh] min-h-[620px] max-h-[1000px] overflow-hidden sm:h-screen sm:min-h-[600px]">
      {/* The visible tagline rotates with each slide, so the page heading stays
          fixed for search engines and screen readers. */}
      <h1 className="sr-only">ISKCON Nairobi: Sri Sri Radha Bankebihari Temple</h1>
      {/* Background Images */}
      {heroImages.map((image, i) => (
        <div
          key={image.src}
          data-slide-index={i}
          data-gita-image={image.src.includes("bhagavad-gita-hero") ? "true" : undefined}
          className={cn(
            "absolute inset-0 transition-opacity duration-2000 ease-in-out",
            i === currentImage ? "opacity-100" : "opacity-0"
          )}
        >
          {readySlides.has(i) ? <HeroPicture image={image} isFirst={i === 0} /> : null}
        </div>
      ))}

      {/* Layered overlays for depth */}
      <div className="absolute inset-0 bg-gradient-to-br from-sunset/20 via-primary/10 to-dusk/55 mix-blend-multiply" />
      <div className="absolute inset-0 bg-gradient-to-b from-dusk/30 via-dusk/20 to-dusk/80" />
      <div className="hero-shade-left absolute inset-0 bg-gradient-to-r from-dusk/70 via-dusk/20 to-transparent transition-opacity duration-2000" />

      {/* Subtle gold accent at bottom */}
      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-gold to-transparent opacity-60" />

      {/* Content */}
      <div className="relative z-10 h-full flex flex-col">
        {/* Main Content */}
        <div className="hero-main flex-1 flex items-end pb-4 section-padding content-width sm:pb-10 lg:pb-14">
          <div className={cn("hero-copy max-w-3xl transition-opacity duration-500", copyVisible ? "opacity-100" : "opacity-0")} data-copy-slide={copyIndex}>
            {/* Entrances use CSS only, so this copy shows without waiting for JavaScript. */}
            {/* Eyebrow */}
            <div className="hero-eyebrow flex items-center gap-3 mb-4 motion-safe:animate-fade-up [animation-fill-mode:both]">
              <span className="eyebrow text-gold">{currentHero.eyebrow}</span>
            </div>

            {/* Gold rule */}
            <div
              className="hero-rule my-6 h-px w-64 bg-gradient-to-r from-gold via-gold/60 to-transparent motion-safe:animate-fade-in [animation-fill-mode:both]"
            />

            {/* Tagline - the signature element */}
            <div className="hero-tagline motion-safe:animate-fade-up [animation-delay:150ms] [animation-fill-mode:both]">
              <p className="font-editorial text-temple-cream/90 text-shadow" style={{ fontSize: "clamp(1.4rem, 3.5vw, 2.25rem)", lineHeight: 1.3, fontStyle: "italic" }}>
                {currentHero.tagline}
              </p>
              <p className="font-body text-white/70 mt-4 text-sm sm:text-base tracking-wide max-w-md leading-relaxed">
                {currentHero.description}
              </p>
            </div>

            {/* CTA Buttons */}
            <div className="hero-ctas flex flex-col gap-3 mt-8 motion-safe:animate-fade-up [animation-delay:300ms] [animation-fill-mode:both] sm:mt-10 sm:flex-row sm:flex-wrap sm:gap-4">
              {currentHero.ctas.map((cta) => (
                <Link
                  key={cta.href}
                  href={cta.href}
                  className={cta.variant === "primary" ? "btn-primary" : "btn-ghost"}
                >
                  {cta.label}
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="hero-bottom section-padding content-width pb-5 sm:pb-8">
          <div className="flex items-end justify-between">
            {/* Image Dots */}
            <div className="-ml-2.5 flex items-center">
              {heroImages.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => showSlide(i)}
                  className="group flex h-11 w-11 items-center justify-center"
                  aria-label={`Show slide ${i + 1}`}
                  aria-current={i === currentImage ? "true" : undefined}
                >
                  <span
                    className={cn(
                      "h-1 transition-all duration-300",
                      i === currentImage ? "w-8 bg-gold" : "w-2 bg-white/60 group-hover:bg-white/80"
                    )}
                  />
                </button>
              ))}
            </div>

            {/* Scroll hint */}
            <div className="flex flex-col items-center gap-2 text-white/70 min-[1024px]:max-[1439px]:mr-16 min-[640px]:max-[1023px]:max-ht-xl:mr-16 max-[1023px]:max-ht-sm:mr-16 max-[639px]:ht-sm:[@media(max-height:660px)]:mr-11">
              <span className="font-body text-xs tracking-[0.15em] uppercase">Scroll</span>
              <ArrowDown size={14} className="animate-bounce" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
