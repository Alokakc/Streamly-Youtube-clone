import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import styled from "styled-components";
import Card from "../components/Card";
import api, { getErrorMessage } from "../api";
import Message from "../components/Message";

const Container = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
`;

const Search = () => {
  const [videos, setVideos] = useState([]);
  const [status, setStatus] = useState("loading");
  const [searchParams] = useSearchParams();
  const q = searchParams.get("q") || "";

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    api
      .get("/videos/search", { params: { q } })
      .then((res) => {
        if (cancelled) return;
        setVideos(res.data);
        setStatus("done");
      })
      .catch((err) => {
        if (cancelled) return;
        setVideos([]);
        setStatus(getErrorMessage(err, "Search failed"));
      });
    return () => {
      cancelled = true;
    };
  }, [q]);

  const removeVideo = (id) => setVideos((prev) => prev.filter((v) => v._id !== id));

  if (status === "loading") return <Message>Searching…</Message>;
  if (status !== "done") return <Message>{status}</Message>;
  if (videos.length === 0) return <Message>No videos match “{q}”.</Message>;

  return (
    <Container>
      {videos.map((video) => (
        <Card key={video._id} video={video} onDelete={removeVideo} />
      ))}
    </Container>
  );
};

export default Search;
