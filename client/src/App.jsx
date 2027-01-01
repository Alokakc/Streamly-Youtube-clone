import { useEffect, useState } from "react";
import { createGlobalStyle, styled, ThemeProvider } from "styled-components";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import Menu from "./components/Menu";
import Navbar from "./components/Navbar";
import BottomNav from "./components/BottomNav";
import { darkTheme, lightTheme } from "./utils/Theme";
import { media, useScreen } from "./utils/media";
import Home from "./pages/Home";
import Video from "./pages/Video";
import SignIn from "./pages/SignIn";
import Search from "./pages/Search";
import api from "./api";
import { loginSuccess, logout } from "./redux/userSlice";

const GlobalStyle = createGlobalStyle`
  *, *::before, *::after {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
  }
  html {
    -webkit-text-size-adjust: 100%; /* no font inflation when a phone rotates */
  }
  body {
    background-color: ${({ theme }) => theme.bg};
    color: ${({ theme }) => theme.text};
    -webkit-tap-highlight-color: transparent;
    overscroll-behavior-y: none;
  }
  img, video {
    max-width: 100%;
    display: block;
  }
  button, input, textarea {
    font: inherit;
    color: inherit;
  }
  a {
    color: inherit;
  }
`;

// The page scrolls as a whole (not inner panels), so phones can hide their
// address bar and scrolling feels native.
const Body = styled.div`
  display: flex;
  align-items: flex-start;
`;

const Main = styled.main`
  flex: 1;
  min-width: 0; /* lets wide content shrink instead of pushing the page sideways */
  padding: 24px;
  min-height: calc(100dvh - 56px);

  @media (max-width: 1279px) {
    padding: 16px;
  }
  ${media.phone} {
    padding: 12px 12px calc(68px + env(safe-area-inset-bottom));
  }
`;

const Layout = () => {
  const screen = useScreen();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false); // desktop: full sidebar or icon rail

  // A new page or a rotated screen closes the drawer.
  useEffect(() => setDrawerOpen(false), [location.pathname, location.search, screen]);

  const toggleMenu = () => (screen === "desktop" ? setCollapsed((c) => !c) : setDrawerOpen((o) => !o));
  const sidebar = screen === "desktop" ? (collapsed ? "rail" : "full") : screen === "tablet" ? "rail" : null;

  return (
    <>
      <Navbar onMenuClick={toggleMenu} />
      <Body>
        {sidebar && <Menu variant={sidebar} />}
        <Main>
          <Routes>
            <Route path="/">
              <Route index element={<Home key="random" type="random" />} />
              <Route path="trends" element={<Home key="trend" type="trend" />} />
              <Route path="subscriptions" element={<Home key="sub" type="sub" />} />
              <Route path="library" element={<Home key="library" type="library" />} />
              <Route path="history" element={<Home key="history" type="history" />} />
              <Route path="tag/:tag" element={<Home key={`tag-${location.pathname}`} type="tag" />} />
              <Route path="search" element={<Search />} />
              <Route path="signin" element={<SignIn />} />
              <Route path="video">
                <Route path=":id" element={<Video />} />
              </Route>
            </Route>
            <Route path="*" element={<Home key="random" type="random" />} />
          </Routes>
        </Main>
      </Body>
      {screen !== "desktop" && <Menu variant="drawer" open={drawerOpen} onClose={() => setDrawerOpen(false)} />}
      {screen === "phone" && <BottomNav />}
    </>
  );
};

function App() {
  const { currentTheme } = useSelector((state) => state.theme);
  const dispatch = useDispatch();

  // Sign-in happens on Cognito's pages and ends with a redirect back here, so
  // ask the server who (if anyone) is signed in on every start.
  useEffect(() => {
    api
      .get("/auth/me")
      .then((res) => dispatch(loginSuccess(res.data)))
      .catch((err) => {
        if (err.response?.status === 401) dispatch(logout());
      });
  }, [dispatch]);

  // Colour of the phone's status bar / browser UI follows the theme.
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", (currentTheme ? darkTheme : lightTheme).bgLighter);
  }, [currentTheme]);

  return (
    <ThemeProvider theme={currentTheme ? darkTheme : lightTheme}>
      <GlobalStyle />
      <BrowserRouter>
        <Layout />
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
