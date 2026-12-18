import { styled, createGlobalStyle, ThemeProvider } from "styled-components";
import Menu from "./components/Menu";
import Navbar from "./components/Navbar";
import { darkTheme, lightTheme } from "./utils/Theme";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import Home from "./pages/Home";
import Video from "./pages/Video";
import SignIn from "./pages/SignIn";
import { useSelector } from "react-redux";
import Search from "./pages/Search";

const GlobalStyle = createGlobalStyle`
  * {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
  }

  html, body { 
    height: 100%;
  }

  #root {
    height: 100%;
  }

`;

const Container = styled.div`
  display: flex;
  height: 100vh;
`;
const Main = styled.div`
  flex: 7;
  overflow-y: auto;
  background-color: ${({ theme }) => theme.bg};

  /* Initial scrollbar settings */
  &::-webkit-scrollbar {
    width: 8px;
  }

  /* Show scrollbar thumb on hover over the Container */
  &::-webkit-scrollbar-thumb {
    background-color: #888;
    border-radius: 2px;
  }
`;
const Wrapper = styled.div`
  height: max-content;
  padding: 22px 26px;
`;

function App() {
  const { currentTheme } = useSelector((state) => state.theme);

  return (
    <ThemeProvider theme={currentTheme ? darkTheme : lightTheme}>
      <GlobalStyle />
      <Container>
        <BrowserRouter>
          <Menu />
          <Main>
            <Navbar />
            <Wrapper>
              <Routes>
                <Route path="/">
                  <Route index element={<Home key="random" type="random" />} />
                  <Route path="trends" element={<Home key="trend" type="trend" />} />
                  <Route path="subscriptions" element={<Home key="sub" type="sub" />} />
                  <Route path="library" element={<Home key="library" type="library" />} />
                  <Route path="history" element={<Home key="history" type="history" />} />
                  <Route path="tag/:tag" element={<Home key="tag" type="tag" />} />
                  <Route path="search" element={<Search />} />
                  <Route path="signin" element={<SignIn />} />
                  <Route path="video">
                    <Route path=":id" element={<Video />} />
                  </Route>
                </Route>
                <Route path="*" element={<Home key="random" type="random" />} />
              </Routes>
            </Wrapper>
          </Main>
        </BrowserRouter>
      </Container>
    </ThemeProvider>
  );
}

export default App;
