import styled from "styled-components";
import { Link } from "react-router-dom";
import MenuIcon from "@mui/icons-material/Menu";
import logo from "../img/logo-3.png";

// Hamburger button + logo; the same in the top bar and at the top of the drawer.
const Wrap = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 0 0 auto;
`;

export const IconButton = styled.button`
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: none;
  border-radius: 50%;
  background: none;
  color: ${({ theme }) => theme.text};
  cursor: pointer;
  flex: 0 0 auto;

  &:active {
    background-color: ${({ theme }) => theme.soft};
  }
  @media (hover: hover) {
    &:hover {
      background-color: ${({ theme }) => theme.soft};
    }
  }
`;

const Brand = styled(Link)`
  display: flex;
  align-items: center;
  gap: 4px;
  text-decoration: none;
  color: ${({ theme }) => theme.text};
  font-size: 19px;
  font-weight: 700;
  letter-spacing: -0.5px;

  img {
    height: 24px;
    width: auto;
  }
`;

const Logo = ({ onMenuClick }) => (
  <Wrap>
    <IconButton type="button" aria-label="Menu" onClick={onMenuClick}>
      <MenuIcon />
    </IconButton>
    <Brand to="/" aria-label="Streamly home">
      <img src={logo} alt="" />
      Streamly
    </Brand>
  </Wrap>
);

export default Logo;
