import React from "react";
import styled from "styled-components";
import logo from "../img/logo-3.png";
import HomeIcon from "@mui/icons-material/Home";
import ExploreOutlinedIcon from "@mui/icons-material/ExploreOutlined";
import SubscriptionsOutlinedIcon from "@mui/icons-material/SubscriptionsOutlined";
import VideoLibraryOutlinedIcon from "@mui/icons-material/VideoLibraryOutlined";
import HistoryOutlinedIcon from "@mui/icons-material/HistoryOutlined";
import LibraryMusicOutlinedIcon from "@mui/icons-material/LibraryMusicOutlined";
import SportsBasketballOutlinedIcon from "@mui/icons-material/SportsBasketballOutlined";
import SportsEsportsOutlinedIcon from "@mui/icons-material/SportsEsportsOutlined";
import MovieCreationOutlinedIcon from "@mui/icons-material/MovieCreationOutlined";
import ArticleOutlinedIcon from "@mui/icons-material/ArticleOutlined";
import LiveTvOutlinedIcon from "@mui/icons-material/LiveTvOutlined";
import SettingsBrightnessOutlinedIcon from "@mui/icons-material/SettingsBrightnessOutlined";
import AccountCircleOutlinedIcon from "@mui/icons-material/AccountCircleOutlined";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { lightTheme, darkTheme } from "../redux/themeSlice";

const Container = styled.div`
  flex: 1.3;
  background-color: ${({ theme }) => theme.bgLighter};
  height: 100vh;
  color: ${({ theme }) => theme.text};
  overflow-y: auto;
  overflow-x: hidden;

  /* Initial scrollbar settings */
  &::-webkit-scrollbar {
    width: 8px;
  }

  /* Show scrollbar thumb on hover over the Container */
  &:hover::-webkit-scrollbar-thumb {
    background-color: #888; /* Visible color */
    border-radius: 2px;
  }
`;

const Wrapper = styled.div`
  padding: 18px 26px; /* 1.125rem = 18px, 1.625rem = 26px */
`;

const Logo = styled.div`
  display: flex;
  align-items: center;
  gap: 5px; /* 0.3125rem = 5px */
  font-weight: bold;
  margin-bottom: 25px; /* 1.5625rem = 25px */
`;

const Img = styled.img`
  height: 25px; /* 1.5625rem = 25px */
  object-fit: contain;
  background-color: transparent;
  border-radius: 0;
`;

const Item = styled.div`
  display: flex;
  align-items: center;
  gap: 20px; /* 1.25rem = 20px */
  cursor: pointer;
  padding: 7.5px 0; /* 0.46875rem = 7.5px */
  width: 103%;
  &:hover {
    background-color: ${({ theme }) => theme.soft};
  }
`;

const Hr = styled.hr`
  margin: 15px 0; /* 0.9375rem = 15px */
  border: 0.5px solid ${({ theme }) => theme.soft}; /* 0.03125rem = 0.5px */
`;

const Login = styled.div`
  display: flex;
  flex-direction: column;
  text-align: center;
`;

const LoginButton = styled.button`
  width: 140px; /* Set a fixed width */
  padding: 5px 15px;
  background-color: transparent;
  border: 1px solid #3ea6ff;
  color: #3ea6ff;
  border-radius: 3px;
  font-weight: 500;
  margin: 10px auto 0 auto; /* Center horizontally with auto margins */
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
`;

const Title = styled.h2`
  font-size: 14px;
  font-weight: 500;
  color: #aaaaaa;
  margin-bottom: 20px;
`;

const linkStyle = { textDecoration: "none", color: "inherit" };

const MAIN_LINKS = [
  { to: "/", icon: <HomeIcon />, label: "Home" },
  { to: "/trends", icon: <ExploreOutlinedIcon />, label: "Explore" },
  { to: "/subscriptions", icon: <SubscriptionsOutlinedIcon />, label: "Subscriptions" },
];

const LIBRARY_LINKS = [
  { to: "/library", icon: <VideoLibraryOutlinedIcon />, label: "Library" },
  { to: "/history", icon: <HistoryOutlinedIcon />, label: "History" },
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

const NavItems = ({ links }) =>
  links.map(({ to, icon, label }) => (
    <Link key={to} to={to} style={linkStyle}>
      <Item>
        {icon}
        {label}
      </Item>
    </Link>
  ));

const Menu = () => {
  const { currentTheme } = useSelector((state) => state.theme);
  const { currentUser } = useSelector((state) => state.user);
  const dispatch = useDispatch();

  const themeSelect = () => {
    dispatch(currentTheme ? lightTheme() : darkTheme());
  };

  return (
    <Container>
      <Wrapper>
        <Link to="/" style={linkStyle}>
          <Logo>
            <Img src={logo} alt="" />
            Streamly
          </Logo>
        </Link>
        <NavItems links={MAIN_LINKS} />
        <Hr />
        <NavItems links={LIBRARY_LINKS} />
        <Hr />
        {!currentUser && (
          <>
            <Login>
              Sign in to like videos, comment and subscribe.
              <Link to="/signin" style={{ textDecoration: "none" }}>
                <LoginButton>
                  <AccountCircleOutlinedIcon />
                  SIGN IN
                </LoginButton>
              </Link>
            </Login>
            <Hr />
          </>
        )}
        <Title>Best of Streamly</Title>
        <NavItems links={CATEGORY_LINKS} />
        <Hr />
        <Item onClick={themeSelect}>
          <SettingsBrightnessOutlinedIcon />
          {currentTheme ? "Light" : "Dark"} Mode
        </Item>
      </Wrapper>
    </Container>
  );
};

export default Menu;
