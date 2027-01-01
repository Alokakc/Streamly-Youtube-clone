import Card from "./Card";
import { useEffect, useState } from "react";
import styled from "styled-components";
import api from "../api";

const Container = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

// Only when the list sits below the video (tablets and phones).
const Heading = styled.h2`
  display: none;
  font-size: 16px;
  font-weight: 500;
  color: ${({ theme }) => theme.text};

  @media (max-width: 1099px) {
    display: block;
  }
`;

const Recommendation = ({ tags, currentId }) => {
  const [videos, setVideos] = useState([]);
  const tagKey = (tags || []).join(",");

  useEffect(() => {
    if (!tagKey) {
      setVideos([]);
      return;
    }
    let cancelled = false;
    api
      .get("/videos/tags", { params: { tags: tagKey } })
      .then((res) => !cancelled && setVideos(res.data))
      .catch(() => !cancelled && setVideos([]));
    return () => {
      cancelled = true;
    };
  }, [tagKey]);

  const others = videos.filter((video) => video._id !== currentId);
  if (others.length === 0) return null;

  return (
    <Container>
      <Heading>Up next</Heading>
      {others.map((video) => (
        <Card type="small" key={video._id} video={video} />
      ))}
    </Container>
  );
};

export default Recommendation;
