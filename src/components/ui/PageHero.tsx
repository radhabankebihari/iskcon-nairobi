import Image from "next/image";
import SharePageButton from "@/components/ui/SharePageButton";

interface PageHeroProps {
  title: string;
  /** Continues the title on the same line, in the same colour. */
  titleAccent?: string;
  subtitle?: string;
  description?: string;
  /** Required for the photo hero. The compact hero has no image. */
  image?: string;
  /** Describe the photo only when it adds meaning beyond the heading over it. */
  imageAlt?: string;
  /** Optional crop position for photo heroes at different viewport sizes. */
  imageClassName?: string;
  /** How wide the photo is drawn. Needed when a tall phone hero crops a wide photo. */
  imageSizes?: string;
  /** Override the standard image shade when a particular photo needs more light. */
  imageOverlayClassName?: string;
  /**
   * Where the photo's subject (faces, Deities, Srila Prabhupada) sits, as
   * "left top right bottom" fractions of the image, comma-separated for several.
   * The screen guard fails if the heading covers it (docs/RENDERING_RULES.md, R5).
   */
  imageSubject?: string;
  /**
   * "photo" is the full image hero. "compact" is a short band without an image,
   * for practical pages such as Contact and individual donation funds.
   */
  variant?: "photo" | "compact";
  /** Short, factual highlights shown under the description, such as hours or location. */
  facts?: string[];
  height?: "sm" | "md" | "lg";
  align?: "left" | "center";
  className?: string;
  contentClassName?: string;
  shareTitle?: string;
  shareLabel?: string;
}

export default function PageHero({
  title,
  titleAccent,
  subtitle,
  description,
  image,
  imageAlt = "",
  imageClassName = "",
  imageSizes = "100vw",
  imageOverlayClassName = "bg-gradient-to-b from-black/50 via-black/40 to-black/70",
  imageSubject,
  variant = "photo",
  facts,
  height = "md",
  align = "left",
  className = "",
  contentClassName = "",
  shareTitle,
  shareLabel,
}: PageHeroProps) {
  const heights = {
    sm: "h-[48vh] min-h-[340px] max-h-[460px] sm:h-[42vh] sm:min-h-[360px] sm:max-h-[500px] ht-xl:max-h-[560px]!",
    md: "h-[52vh] min-h-[380px] max-h-[540px] sm:h-[50vh] sm:min-h-[420px] sm:max-h-[580px]",
    lg: "h-[58vh] min-h-[440px] max-h-[660px] sm:h-[65vh] sm:min-h-[500px] sm:max-h-[720px]",
  };
  const compact = variant === "compact" || !image;
  // RR-05: on very short screens (phones turned sideways) the photo hero fills the
  // screen exactly, so its words always end on the first screen.
  // Below 300px tall (a desktop browser zoomed to 400-500%) the words no longer fit
  // one screen, so the hero grows to hold them instead of pushing them under the header.
  const landscapePhone = "max-ht-sm:h-svh! max-ht-sm:min-h-0! max-ht-sm:max-h-none! max-ht-xs:h-auto!";
  const heading = titleAccent ? `${title} ${titleAccent}` : title;

  return (
    <section
      className={`relative overflow-hidden ${compact ? "bg-dusk" : heights[height]} ${compact ? "" : `${className} ${landscapePhone}`}`}
    >
      {!compact && image && (
        <>
          <Image src={image} alt={imageAlt} fill sizes={imageSizes} loading="eager" fetchPriority="high" className={`object-cover ${imageClassName}`} data-subject={imageSubject} />
          <div className={`absolute inset-0 ${imageOverlayClassName}`} />
          {align === "left" && <div className="absolute inset-0 bg-gradient-to-r from-black/40 to-transparent" />}
        </>
      )}

      {/* Bottom gold line */}
      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-gold/50 to-transparent" />

      <div
        className={`relative z-10 flex flex-col ${compact ? "pt-32 pb-10 sm:pt-36 sm:pb-12" : "h-full justify-end pt-32 pb-10 sm:pt-36 sm:pb-14 max-ht-xs:h-auto! max-ht-xs:min-h-svh! max-ht-sm:pt-[calc(var(--site-solid-header-height,51px)+1rem)]! max-ht-sm:pb-6! max-[767px]:max-ht-sm:pr-16!"} section-padding content-width ${contentClassName} ${align === "center" ? "items-center text-center" : ""}`}
      >
        {subtitle && <span className="eyebrow text-gold block mb-3">{subtitle}</span>}

        <h1
          className="font-display text-white text-shadow leading-tight max-w-4xl"
          style={{ fontSize: compact ? "clamp(2rem, 8vw, 3.5rem)" : "clamp(2.25rem, min(9vw, 11vh), 4.25rem)" }}
        >
          {heading}
        </h1>

        {description && (
          <p className="font-body text-white/80 text-sm sm:text-base mt-4 max-w-xl leading-relaxed">{description}</p>
        )}
        {shareTitle && <div className="mt-2"><SharePageButton title={shareTitle} label={shareLabel} /></div>}

        {facts && facts.length > 0 && (
          <ul className={`mt-5 flex flex-wrap gap-x-6 gap-y-2 ${align === "center" ? "justify-center" : ""}`}>
            {facts.map((fact) => (
              <li key={fact} className="flex items-center gap-2 font-body text-sm font-medium text-white/90">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-gold" aria-hidden="true" />
                {fact}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
