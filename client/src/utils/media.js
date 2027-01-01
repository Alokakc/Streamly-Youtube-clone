import { useEffect, useState } from "react";

// One set of screen sizes for the whole app (same idea as YouTube's layout):
//   phone   < 700px    no sidebar: drawer + bottom tab bar, one column
//   tablet  700-1279   icon rail, drawer for the full menu
//   desktop >= 1280    full sidebar (the menu button collapses it to the rail)
export const BREAKPOINTS = { tablet: 700, desktop: 1280 };

const phoneQuery = `(max-width: ${BREAKPOINTS.tablet - 1}px)`;
const desktopQuery = `(min-width: ${BREAKPOINTS.desktop}px)`;

// For styled-components: ${media.phone} { ... }
export const media = {
  phone: `@media ${phoneQuery}`,
  notPhone: `@media (min-width: ${BREAKPOINTS.tablet}px)`,
  desktop: `@media ${desktopQuery}`,
  hover: "@media (hover: hover)", // real mouse: touch screens get no sticky hover colours
};

export const useMediaQuery = (query) => {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const update = () => setMatches(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [query]);
  return matches;
};

// "phone" | "tablet" | "desktop", updated live when the window is resized or rotated.
export const useScreen = () => {
  const phone = useMediaQuery(phoneQuery);
  const desktop = useMediaQuery(desktopQuery);
  if (phone) return "phone";
  return desktop ? "desktop" : "tablet";
};
