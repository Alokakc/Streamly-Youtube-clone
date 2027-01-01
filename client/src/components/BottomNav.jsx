import styled from "styled-components";
import { NavLink } from "react-router-dom";
import { useSelector } from "react-redux";
import HomeIcon from "@mui/icons-material/Home";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import ExploreIcon from "@mui/icons-material/Explore";
import ExploreOutlinedIcon from "@mui/icons-material/ExploreOutlined";
import SubscriptionsIcon from "@mui/icons-material/Subscriptions";
import SubscriptionsOutlinedIcon from "@mui/icons-material/SubscriptionsOutlined";
import VideoLibraryIcon from "@mui/icons-material/VideoLibrary";
import VideoLibraryOutlinedIcon from "@mui/icons-material/VideoLibraryOutlined";
import AccountCircleOutlinedIcon from "@mui/icons-material/AccountCircleOutlined";

// Phone-only tab bar at the bottom of the screen, within thumb reach.
const Bar = styled.nav`
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 1000;
  display: flex;
  height: calc(56px + env(safe-area-inset-bottom));
  padding-bottom: env(safe-area-inset-bottom); /* above the iPhone home bar */
  background-color: ${({ theme }) => theme.bg};
  border-top: 1px solid ${({ theme }) => theme.soft};
`;

const Tab = styled(NavLink)`
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  font-size: 10px;
  text-decoration: none;
  color: ${({ theme }) => theme.textSoft};

  &.active {
    color: ${({ theme }) => theme.text};
  }
  &:active svg {
    transform: scale(0.9);
  }
`;

const BottomNav = () => {
  const { currentUser } = useSelector((state) => state.user);
  const tabs = [
    { to: "/", label: "Home", icon: <HomeOutlinedIcon />, active: <HomeIcon />, end: true },
    { to: "/trends", label: "Explore", icon: <ExploreOutlinedIcon />, active: <ExploreIcon /> },
    { to: "/subscriptions", label: "Subscriptions", icon: <SubscriptionsOutlinedIcon />, active: <SubscriptionsIcon /> },
    currentUser
      ? { to: "/library", label: "You", icon: <VideoLibraryOutlinedIcon />, active: <VideoLibraryIcon /> }
      : { to: "/signin", label: "Sign in", icon: <AccountCircleOutlinedIcon /> },
  ];
  return (
    <Bar aria-label="Tabs">
      {tabs.map(({ to, label, icon, active, end }) => (
        <Tab key={to} to={to} end={end}>
          {({ isActive }) => (
            <>
              {isActive && active ? active : icon}
              {label}
            </>
          )}
        </Tab>
      ))}
    </Bar>
  );
};

export default BottomNav;
