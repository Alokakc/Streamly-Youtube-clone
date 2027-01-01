import { useEffect } from "react";
import styled, { css } from "styled-components";
import HomeIcon from "@mui/icons-material/Home";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import ExploreIcon from "@mui/icons-material/Explore";
import ExploreOutlinedIcon from "@mui/icons-material/ExploreOutlined";
import SubscriptionsIcon from "@mui/icons-material/Subscriptions";
import SubscriptionsOutlinedIcon from "@mui/icons-material/SubscriptionsOutlined";
import VideoLibraryIcon from "@mui/icons-material/VideoLibrary";
import VideoLibraryOutlinedIcon from "@mui/icons-material/VideoLibraryOutlined";
import HistoryIcon from "@mui/icons-material/History";
import LibraryMusicOutlinedIcon from "@mui/icons-material/LibraryMusicOutlined";
import SportsBasketballOutlinedIcon from "@mui/icons-material/SportsBasketballOutlined";
import SportsEsportsOutlinedIcon from "@mui/icons-material/SportsEsportsOutlined";
import MovieCreationOutlinedIcon from "@mui/icons-material/MovieCreationOutlined";
import ArticleOutlinedIcon from "@mui/icons-material/ArticleOutlined";
import LiveTvOutlinedIcon from "@mui/icons-material/LiveTvOutlined";
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined";
import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined";
import AccountCircleOutlinedIcon from "@mui/icons-material/AccountCircleOutlined";
import { NavLink, Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { lightTheme, darkTheme } from "../redux/themeSlice";
import { media } from "../utils/media";
import Logo from "./Logo";

// One menu, three looks:
//   full   - desktop sidebar (240px, icons + labels, sign-in box, categories)
//   rail   - tablet / collapsed desktop (72px, icon above a small label)
//   drawer - slides in over the page from the left (phones, tablets)

const sticky = css`
  position: sticky;
  top: 56px;
  height: calc(100dvh - 56px);
`;

const Container = styled.nav`
  flex: 0 0 auto;
  background-color: ${({ theme }) => theme.bg};
  color: ${({ theme }) => theme.text};
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: transparent transparent;
  &:hover {
    scrollbar-color: ${({ theme }) => theme.soft} transparent;
  }

  ${({ $variant }) =>
    $variant === "full" &&
    css`
      ${sticky};
      width: 240px;
      padding: 12px;
    `}
  ${({ $variant }) =>
    $variant === "rail" &&
    css`
      ${sticky};
      width: 72px;
      padding: 4px;
    `}
  ${({ $variant, $open }) =>
    $variant === "drawer" &&
    css`
      position: fixed;
      z-index: 1300;
      top: 0;
      left: 0;
      bottom: 0;
      width: min(280px, 85vw);
      padding: 0 12px calc(16px + env(safe-area-inset-bottom));
      background-color: ${({ theme }) => theme.bgLighter};
      transform: translateX(${$open ? "0" : "-100%"});
      visibility: ${$open ? "visible" : "hidden"};
      transition: transform 0.25s ease, visibility 0.25s;
      box-shadow: ${$open ? "0 0 24px rgba(0,0,0,0.4)" : "none"};
    `}
`;

const Backdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1250;
  background: rgba(0, 0, 0, 0.5);
  opacity: ${({ $open }) => ($open ? 1 : 0)};
  pointer-events: ${({ $open }) => ($open ? "auto" : "none")};
  transition: opacity 0.25s ease;
`;

const DrawerHead = styled.div`
  height: 56px;
  display: flex;
  align-items: center;
  padding-left: 4px;
`;

const Item = styled(NavLink)`
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 0 12px;
  min-height: 44px; /* comfortable touch target */
  border-radius: 10px;
  text-decoration: none;
  color: inherit;
  font-size: 14px;
  cursor: pointer;
  border: none;
  background: none;
  width: 100%;
  text-align: left;

  svg {
    flex: 0 0 auto;
  }
  ${media.hover} {
    &:hover {
      background-color: ${({ theme }) => theme.soft};
    }
  }
  &.active {
    background-color: ${({ theme }) => theme.soft};
    font-weight: 500;
  }

  ${({ $rail }) =>
    $rail &&
    css`
      flex-direction: column;
      justify-content: center;
      gap: 6px;
      padding: 14px 0;
      font-size: 10px;
      text-align: center;
    `}
`;

const Hr = styled.hr`
  margin: 12px 0;
  border: none;
  border-top: 1px solid ${({ theme }) => theme.soft};
`;

const SignInBox = styled.div`
  padding: 4px 12px;
  font-size: 14px;
  line-height: 1.4;
  color: ${({ theme }) => theme.textSoft};
`;

const SignInButton = styled(Link)`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 12px;
  padding: 6px 14px;
  border: 1px solid ${({ theme }) => theme.soft};
  border-radius: 999px;
  color: #3ea6ff;
  font-weight: 500;
  text-decoration: none;
`;

const Title = styled.h2`
  padding: 6px 12px;
  font-size: 16px;
  font-weight: 500;
`;

const MAIN_LINKS = [
  { to: "/", icon: <HomeOutlinedIcon />, active: <HomeIcon />, label: "Home", end: true },
  { to: "/trends", icon: <ExploreOutlinedIcon />, active: <ExploreIcon />, label: "Explore" },
  { to: "/subscriptions", icon: <SubscriptionsOutlinedIcon />, active: <SubscriptionsIcon />, label: "Subscriptions" },
];

const LIBRARY_LINKS = [
  { to: "/library", icon: <VideoLibraryOutlinedIcon />, active: <VideoLibraryIcon />, label: "Library" },
  { to: "/history", icon: <HistoryIcon />, label: "History" },
];

// Each category shows videos tagged with that word.
const CATEGORY_LINKS = [
  { to: "/tag/music", icon: <LibraryMusicOutlinedIcon />, label: "Music" },
  { to: "/tag/sports", icon: <SportsBasketballOutlinedIcon />, label: "Sports" },
  { to: "/tag/gaming", icon: <SportsEsportsOutlinedIcon />, label: "Gaming" },
  { to: "/tag/movies", icon: <MovieCreationOutlinedIcon />, label: "Movies" },
  { to: "/tag/news", icon: <ArticleOutlinedIcon />, label: "News" },
  { to: "/tag/live", icon: <LiveTvOutlinedIcon />, label: "Live" },
];

const NavItems = ({ links, rail }) =>
  links.map(({ to, icon, active, label, end }) => (
    <Item key={to} to={to} end={end} $rail={rail}>
      {({ isActive }) => (
        <>
          {isActive && active ? active : icon}
          <span>{label}</span>
        </>
      )}
    </Item>
  ));

const Menu = ({ variant = "full", open = false, onClose }) => {
  const { currentTheme } = useSelector((state) => state.theme);
  const { currentUser } = useSelector((state) => state.user);
  const dispatch = useDispatch();
  const drawer = variant === "drawer";

  // Drawer: Escape closes it, and the page behind must not scroll.
  useEffect(() => {
    if (!drawer || !open) return;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [drawer, open, onClose]);

  const themeToggle = (
    <Item as="button" type="button" $rail={variant === "rail"} onClick={() => dispatch(currentTheme ? lightTheme() : darkTheme())}>
      {currentTheme ? <LightModeOutlinedIcon /> : <DarkModeOutlinedIcon />}
      <span>{variant === "rail" ? "Theme" : `${currentTheme ? "Light" : "Dark"} mode`}</span>
    </Item>
  );

  if (variant === "rail") {
    return (
      <Container $variant="rail" aria-label="Main">
        <NavItems links={[...MAIN_LINKS, LIBRARY_LINKS[0]]} rail />
        {themeToggle}
      </Container>
    );
  }

  return (
    <>
      {drawer && <Backdrop $open={open} onClick={onClose} />}
      <Container $variant={variant} $open={open} aria-label="Main" aria-hidden={drawer && !open}>
        {drawer && (
          <DrawerHead>
            <Logo onMenuClick={onClose} />
          </DrawerHead>
        )}
        <NavItems links={MAIN_LINKS} />
        <Hr />
        <NavItems links={LIBRARY_LINKS} />
        <Hr />
        {!currentUser && (
          <>
            <SignInBox>
              Sign in to like videos, comment and subscribe.
              <br />
              <SignInButton to="/signin">
                <AccountCircleOutlinedIcon /> Sign in
              </SignInButton>
            </SignInBox>
            <Hr />
          </>
        )}
        <Title>Explore</Title>
        <NavItems links={CATEGORY_LINKS} />
        <Hr />
        {themeToggle}
      </Container>
    </>
  );
};

export default Menu;
