import React, { useEffect, useState } from "react";
import styled from "styled-components";
import Card from "../components/Card";
import axios from "axios";

const Container = styled.div`
  display: flex;
  justify-content: space-around;
  flex-wrap: wrap;
  gap: 20px;
`;

const Home = ({ type }) => {
  const [videos, setVideos] = useState([]);

  const fetchVideos = async () => {
    const res = await axios.get(`http://localhost:5001/api/videos/${type}`);
    setVideos(res.data);
  };

  useEffect(() => {
    fetchVideos();
  }, [type]);

  return (
    <Container>
      {videos.map((video) => {
        return <Card key={video._id} video={video} onDelete={fetchVideos} />;
      })}
    </Container>
  );
};

export default Home;
