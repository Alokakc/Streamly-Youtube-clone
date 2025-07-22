import React, { useEffect, useState } from "react";
import styled from "styled-components";
import ThumbUpOutlinedIcon from "@mui/icons-material/ThumbUpOutlined";
import ThumbUpIcon from "@mui/icons-material/ThumbUp";
import ThumbDownOffAltOutlinedIcon from "@mui/icons-material/ThumbDownOffAltOutlined";
import ThumbDownIcon from "@mui/icons-material/ThumbDown";
import ReplyOutlinedIcon from "@mui/icons-material/ReplyOutlined";
import AddTaskOutlinedIcon from "@mui/icons-material/AddTaskOutlined";
import Comments from "../components/Comments";
import Card from "../components/Card";
import { useDispatch, useSelector } from "react-redux";
import { useParams } from "react-router-dom";
import axios from "axios";
import { like, dislike, fetchSuccess } from "../redux/videoSlice";
import { format } from "timeago.js";
import { subscription } from "../redux/userSlice";
import Recommendation from "../components/Recommendation";
import { useMemo } from "react";

const Container = styled.div`
  display: flex;
  gap: 24px;
  height: 100vh;
`;
const Content = styled.div`
  flex: 5;
  overflow-y: auto;
  &::-webkit-scrollbar {
    display: none;
  }

  -ms-overflow-style: none;
  scrollbar-width: none;
`;

const VideoWrapper = styled.div`
  position: relative;
  width: 100%;

  iframe {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    border: none;
  }
`;

const Title = styled.h1`
  font-size: 18px;
  font-weight: 400;
  margin-top: 20px;
  margin-bottom: 10px;
  color: ${({ theme }) => theme.text};
`;

const Details = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
`;

const Info = styled.span`
  color: ${({ theme }) => theme.textSoft};
`;

const Buttons = styled.div`
  display: flex;
  gap: 20px;
`;

const Button = styled.div`
  display: flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  color: ${({ theme }) => theme.text};
`;

const Hr = styled.hr`
  margin: 15px 0px;
  border: 0.5px solid ${({ theme }) => theme.soft};
`;

const Channel = styled.div`
  display: flex;
  justify-content: space-between;
`;

const ChannelInfo = styled.div`
  display: flex;
  gap: 20px;
`;

const ChannelImage = styled.img`
  width: 50px;
  height: 50px;
  border-radius: 50%;
`;

const ChannelDetail = styled.div`
  display: flex;
  flex-direction: column;
  color: ${({ theme }) => theme.text};
`;

const ChannelName = styled.span`
  font-weight: 500;
`;

const ChannelCounter = styled.span`
  margin-top: 5px;
  margin-bottom: 20px;
  color: ${({ theme }) => theme.textSoft};
  font-size: 12px;
`;

const Description = styled.p`
  font-size: 14px;
`;

const Subscribe = styled.button`
  background-color: #cc1a00;
  font-weight: 500;
  color: white;
  border: none;
  border-radius: 3px;
  height: max-content;
  padding: 10px 15px;
  cursor: pointer;
  min-width: 110px;
  text-align: center;
`;

const VideoFrame = styled.video`
  width: 100%;
  max-height: 500px;
  background: black;
`;

const Video = () => {
  const { currentUser } = useSelector((state) => state.user);
  const { currentVideo } = useSelector((state) => state.video);
  const dispatch = useDispatch();
  const { id: path } = useParams();
  const [channel, setChannel] = useState({});
  const memoizedTags = useMemo(() => currentVideo.tags, [currentVideo._id]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const videoRes = await axios.get(
          `http://localhost:5001/api/videos/stream/${path}`,
          { withCredentials: true }
        );

        const channelRes = await axios.get(
          `http://localhost:5001/api/users/find/${videoRes.data.userId}`,
          { withCredentials: true }
        );
        
        setChannel(channelRes.data);
        dispatch(fetchSuccess(videoRes.data));
      } catch (error) {
        console.error("Error fetching data:", error);
      }
    };
    fetchData();
  }, [path, dispatch]);

  useEffect(() => {
    const addView = async () => {
      await axios.post(
          `http://localhost:5001/api/videos/view/${currentVideo._id}`
        );
    }
    addView();
  }, [path])  

  const handleLikes = async () => {
    try {
      await axios.put(
        `http://localhost:5001/api/users/like/${currentVideo._id}`,
        {},
        { withCredentials: true }
      );
      dispatch(like(currentUser._id));
    } catch (error) {
      alert("Either token is invalid or expired!!! Please login again.");
    }
  };

  const handleDislikes = async () => {
    try {
      await axios.put(
        `http://localhost:5001/api/users/dislike/${currentVideo._id}`,
        {},
        { withCredentials: true }
      );
      dispatch(dislike(currentUser._id));
    } catch (error) {
      alert("Either token is invalid or expired!!! Please login again.");
    }
  };

  const handleSubscribe = async () => {
    if (!currentUser) {
      alert("Either token is invalid or expired!!! Please login again.");
    }
    if (!currentUser.subscribedUsers.includes(channel._id)) {
      try {
        await axios.put(
          `http://localhost:5001/api/users/sub/${channel._id}`,
          {},
          { withCredentials: true }
        );
      } catch (error) {
        alert("Either token is invalid or expired!!! Please login again.");
      }
    } else {
      try {
        await axios.put(
          `http://localhost:5001/api/users/unsub/${channel._id}`,
          {},
          { withCredentials: true }
        );
      } catch (error) {
        alert("Either token is invalid or expired!!! Please login again.");
      }
    }
    dispatch(subscription(channel._id));
  };

  return (
    <Container>
      <Content>
        <VideoWrapper>
          <VideoFrame src={currentVideo.videoUrl} autoPlay controls />
        </VideoWrapper>
        <Title>{currentVideo.title}</Title>
        <Details>
          <Info>
            {currentVideo?.views} views • {format(currentVideo?.createdAt)}
          </Info>
          <Buttons>
            <Button onClick={handleLikes}>
              {currentVideo.likes?.includes(currentUser?._id) ? (
                <ThumbUpIcon />
              ) : (
                <ThumbUpOutlinedIcon />
              )}{" "}
              {currentVideo?.likes?.length}
            </Button>
            <Button onClick={handleDislikes}>
              {currentVideo.dislikes?.includes(currentUser?._id) ? (
                <ThumbDownIcon />
              ) : (
                <ThumbDownOffAltOutlinedIcon />
              )}{" "}
              Dislike
            </Button>
            <Button>
              <ReplyOutlinedIcon /> Share
            </Button>
            <Button>
              <AddTaskOutlinedIcon /> Save
            </Button>
          </Buttons>
        </Details>
        <Hr />
        <Channel>
          <ChannelInfo>
            <ChannelImage src={channel.img}></ChannelImage>
            <ChannelDetail>
              <ChannelName>{channel.name}</ChannelName>
              <ChannelCounter>{channel.subscribers} subscribers</ChannelCounter>
              <Description>{currentVideo?.desc}</Description>
            </ChannelDetail>
          </ChannelInfo>
          <Subscribe onClick={handleSubscribe}>
            {currentUser && currentUser.subscribedUsers?.includes(channel._id)
              ? "SUBSCRIBED"
              : "SUBSCRIBE"}
          </Subscribe>
        </Channel>
        <Hr />

        <Comments videoId={currentVideo._id} />
      </Content>
      <Recommendation tags={memoizedTags} />
    </Container>
  );
};

export default Video;
