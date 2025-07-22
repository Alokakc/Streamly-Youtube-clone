import Card from "./Card";
import axios from "axios";
import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import styled from "styled-components";


const Container = styled.div`
  flex: 2;
  overflow-y: auto;
  &::-webkit-scrollbar {
    display: none;
  }

  -ms-overflow-style: none;
  scrollbar-width: none;
`;

const Recommendation = ({ tags }) => {
    const [videos, setVideos] = useState([]);
    const { currentVideo } = useSelector((state) => state.video);
    useEffect(() => {
        const fetchVideos = async () => {
            const res = await axios.get(`http://localhost:5001/api/videos/tags?tags=${tags}`);           
            setVideos(res.data);
        };
        fetchVideos();
    }, [JSON.stringify(tags)]);
  return (
    <Container>   
        {videos.map((video) => {
            return currentVideo._id != video._id && <Card type="small" key={video._id} video={video} />
        })}
    </Container>
  )
};

export default Recommendation;
