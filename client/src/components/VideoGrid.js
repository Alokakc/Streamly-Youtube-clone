import styled from "styled-components";
import { media } from "../utils/media";

// As many columns as fit (min 280px each): 1 on phones, 2-3 on tablets,
// 3-5 on laptops and monitors. Used by the home feeds and search.
const VideoGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 40px 16px;
  max-width: 2200px;
  margin: 0 auto;

  @media (min-width: 1800px) {
    grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  }
  ${media.phone} {
    grid-template-columns: 1fr;
    gap: 24px;
    margin: 0 -12px; /* thumbnails run edge to edge, like the YouTube app */
  }
  /* Two columns on large phones in landscape and small tablets */
  @media (min-width: 540px) and (max-width: 699px) {
    grid-template-columns: repeat(2, 1fr);
    gap: 24px 12px;
    margin: 0;
  }
`;

export const Heading = styled.h2`
  grid-column: 1 / -1;
  font-size: 20px;
  font-weight: 700;
  color: ${({ theme }) => theme.text};
  text-transform: capitalize;
  margin-bottom: -16px;

  ${media.phone} {
    padding: 0 12px;
    margin-bottom: -8px;
  }
`;

export default VideoGrid;
