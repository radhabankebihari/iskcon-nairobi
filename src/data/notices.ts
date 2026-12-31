import type { FestivalState } from "@/lib/kirtanSafariState";

export type SiteNotice = {
  id: string;
  title: string;
  body: string;
  dateLabel: string;
  tag: string;
  href: string;
  priority?: "high" | "normal";
  startsAt?: string;
  expiresAt?: string;
};

export const siteNotices: SiteNotice[] = [
  {
    id: "new-years-eve-kirtan-2026",
    title: "New Year's Eve kirtan tonight",
    body: "Welcome 2027 with the holy names. Join us at the temple tonight, Thursday 31 December, for kirtan from 7:30 PM to midnight. Everyone is welcome.",
    dateLabel: "Tonight, 7:30 PM",
    tag: "Kirtan",
    href: "/visit",
    priority: "high",
    expiresAt: "2027-01-01T00:00:00+03:00",
  },
  {
    id: "new-year-2027",
    title: "Happy New Year 2027",
    body: "May Sri Sri Radha Bankebihari bless you and your family with peace, good health, and devotion in the year ahead. See the festivals and Ekadashi days coming up in 2027.",
    dateLabel: "1 Jan 2027",
    tag: "Greeting",
    href: "/festivals",
    priority: "high",
    startsAt: "2027-01-01T00:00:00+03:00",
    expiresAt: "2027-01-08T00:00:00+03:00",
  },
  {
    id: "welcome-to-iskcon-nairobi",
    title: "Welcome to ISKCON Nairobi",
    body: "Welcome to the ISKCON Nairobi website. Explore temple timings, festivals, classes, service opportunities, guest facilities, and ways to connect with Sri Sri Radha Bankebihari Temple.",
    dateLabel: "Welcome",
    tag: "Notice",
    href: "/",
    priority: "high",
  },
  {
    id: "radhastami-2026",
    title: "Radhastami at ISKCON Nairobi",
    body: "Join us in celebrating the appearance of Srimati Radharani with kirtan, class, special worship, offerings, service, and prasadam.",
    dateLabel: "19 Sep 2026",
    tag: "Festival",
    href: "/festivals/radhashtami",
    priority: "high",
    expiresAt: "2026-09-20T00:00:00+03:00",
  },
  {
    id: "kirtan-safari-2026-registration",
    title: "Kirtan Safari 2026 registration is open",
    body: "Reserve your place for the four-day Kirtan Safari celebration at ISKCON Nairobi, beginning with Adivas on 27 August.",
    dateLabel: "27-30 Aug 2026",
    tag: "Festival",
    href: "/festivals/kirtan-safari",
    priority: "high",
  },
  {
    id: "ekadashi-festival-reminders",
    title: "Ekadashi and festival reminders",
    body: "Get a reminder on your device for Ekadashi and major festivals. Turn it on from the temple calendar page.",
    dateLabel: "Reminders",
    tag: "Calendar",
    href: "/festivals",
  },
];

export function getSiteNotices(festivalState: FestivalState, now = Date.now()): SiteNotice[] {
  const unexpiredNotices = siteNotices.filter(
    (notice) =>
      (!notice.startsAt || new Date(notice.startsAt).getTime() <= now) &&
      (!notice.expiresAt || new Date(notice.expiresAt).getTime() > now)
  );
  const currentNotices = festivalState.phase === "concluded"
    ? unexpiredNotices.filter((notice) => notice.id !== "kirtan-safari-2026-registration")
    : unexpiredNotices;

  return currentNotices.map((notice) => {
    if (notice.id !== "kirtan-safari-2026-registration") return notice;

    if (festivalState.phase === "live") {
      return {
        ...notice,
        title: `Kirtan Safari is live: ${festivalState.currentDay?.theme ?? "Join the kirtan"}`,
        body: "Join today's programme at Hare Krishna Temple Nairobi. Registration, directions, the live programme, and broadcast links are available on the festival page.",
        dateLabel: festivalState.currentDay?.shortLabel ?? "Live now",
        tag: "Live Festival",
      };
    }

    if (festivalState.phase === "between-days") {
      return {
        ...notice,
        title: "Kirtan Safari continues tomorrow",
        body: festivalState.nextDay
          ? `Today's programme has concluded. Join us tomorrow for ${festivalState.nextDay.theme} at Hare Krishna Temple Nairobi.`
          : "Today's programme has concluded. Open the festival page for the next confirmed programme.",
        dateLabel: festivalState.nextDay?.shortLabel ?? "Continues",
        tag: "Festival Update",
      };
    }

    return notice;
  });
}
