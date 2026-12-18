import Card from "./Card";
import React, { useEffect, useState } from "react";
import styled from "styled-components";
import api from "../api";

const Container = styled.div`
  flex: 2;
  overflow-y: auto;
  &::-webkit-scrollbar {
    display: none;
  }

  -ms-overflow-style: none;
  scrollbar-width: none;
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

  return (
    <Container>
      {videos
        .filter((video) => video._id !== currentId)
        .map((video) => (
          <Card type="small" key={video._id} video={video} />
        ))}
    </Container>
  );
};

export default Recommendation;
