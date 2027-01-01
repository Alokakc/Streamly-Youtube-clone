import styled from "styled-components";
import PersonIcon from "@mui/icons-material/Person";

// Profile picture, or the first letter of the name on a coloured circle.
const Circle = styled.div`
  flex: 0 0 auto;
  width: ${({ $size }) => $size}px;
  height: ${({ $size }) => $size}px;
  border-radius: 50%;
  overflow: hidden;
  display: grid;
  place-items: center;
  background-color: ${({ $color }) => $color};
  ${({ $empty }) => $empty && "background-color: #717171;"}
  color: #fff;
  font-size: ${({ $size }) => Math.round($size * 0.45)}px;
  font-weight: 500;
  user-select: none;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`;

const COLORS = ["#e8590c", "#1c7ed6", "#2f9e44", "#ae3ec9", "#f08c00", "#0c8599", "#e03131"];
const colorFor = (name = "") => COLORS[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % COLORS.length];

const Avatar = ({ src, name = "", size = 36, ...rest }) => (
  <Circle $size={size} $color={colorFor(name)} $empty={!src && !name.trim()} {...rest}>
    {src ? (
      <img src={src} alt="" referrerPolicy="no-referrer" />
    ) : name.trim() ? (
      name.trim()[0].toUpperCase()
    ) : (
      <PersonIcon style={{ fontSize: size * 0.6 }} />
    )}
  </Circle>
);

export default Avatar;
