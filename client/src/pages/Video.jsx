import React, { useEffect, useRef, useState } from "react";
import styled from "styled-components";
import ThumbUpOutlinedIcon from "@mui/icons-material/ThumbUpOutlined";
import ThumbUpIcon from "@mui/icons-material/ThumbUp";
import ThumbDownOffAltOutlinedIcon from "@mui/icons-material/ThumbDownOffAltOutlined";
import ThumbDownIcon from "@mui/icons-material/ThumbDown";
import ReplyOutlinedIcon from "@mui/icons-material/ReplyOutlined";
import Comments from "../components/Comments";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import { format } from "timeago.js";
import {
  fetchStart,
  fetchSuccess,
  fetchFailure,
  setReactions,
  setViews,
} from "../redux/videoSlice";
import { subscription } from "../redux/userSlice";
import { addToHistory } from "../redux/historySlice";
import Recommendation from "../components/Recommendation";
import api, { getErrorMessage } from "../api";
import Message from "../components/Message";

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
  const navigate = useNavigate();
  const { id: path } = useParams();
  const [channel, setChannel] = useState({});
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const countedView = useRef(null);

  // Only show the stored video once it is the one in the URL.
  const video = currentVideo?._id === path ? currentVideo : null;

  useEffect(() => {
    let cancelled = false;
    setError("");
    setChannel({});

    const fetchData = async () => {
      dispatch(fetchStart());
      try {
        const videoRes = await api.get(`/videos/stream/${path}`);
        if (cancelled) return;
        dispatch(fetchSuccess(videoRes.data));
        dispatch(addToHistory(videoRes.data));

        const channelRes = await api.get(`/users/find/${videoRes.data.userId}`);
        if (!cancelled) setChannel(channelRes.data);
      } catch (err) {
        if (cancelled) return;
        if (err.config?.url?.startsWith("/videos/")) {
          dispatch(fetchFailure());
          setError(getErrorMessage(err, "Could not load this video"));
        }
      }
    };
    fetchData();

    return () => {
      cancelled = true;
    };
  }, [path, dispatch]);

  // Count one view per visit to a video (the ref also stops React StrictMode
  // from counting twice in development).
  useEffect(() => {
    if (countedView.current === path) return;
    countedView.current = path;
    api
      .post(`/videos/view/${path}`)
      .then((res) => dispatch(setViews({ id: path, views: res.data.views })))
      .catch(() => {});
  }, [path, dispatch]);

  const requireLogin = () => {
    if (currentUser) return true;
    navigate("/signin");
    return false;
  };

  const handleReaction = async (kind) => {
    if (!requireLogin()) return;
    try {
      const res = await api.put(`/users/${kind}/${video._id}`);
      dispatch(setReactions({ id: video._id, ...res.data }));
    } catch (err) {
      alert(getErrorMessage(err, "Something went wrong, please try again."));
    }
  };

  const isOwnChannel = currentUser?._id === channel._id;
  const isSubscribed = !!currentUser?.subscribedUsers?.includes(channel._id);

  const handleSubscribe = async () => {
    if (!requireLogin() || !channel._id || isOwnChannel) return;
    try {
      await api.put(`/users/${isSubscribed ? "unsub" : "sub"}/${channel._id}`);
      dispatch(subscription(channel._id));
      setChannel((prev) => ({
        ...prev,
        subscribers: Math.max(0, (prev.subscribers || 0) + (isSubscribed ? -1 : 1)),
      }));
    } catch (err) {
      alert(getErrorMessage(err, "Could not update your subscription"));
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link:", window.location.href);
    }
  };

  if (error) return <Message>{error}</Message>;
  if (!video) return <Message>Loading…</Message>;

  const liked = !!currentUser && video.likes?.includes(currentUser._id);
  const disliked = !!currentUser && video.dislikes?.includes(currentUser._id);

  return (
    <Container>
      <Content>
        <VideoWrapper>
          <VideoFrame src={video.videoUrl} autoPlay controls />
        </VideoWrapper>
        <Title>{video.title}</Title>
        <Details>
          <Info>
            {video.views} views • {format(video.createdAt)}
          </Info>
          <Buttons>
            <Button onClick={() => handleReaction("like")}>
              {liked ? <ThumbUpIcon /> : <ThumbUpOutlinedIcon />} {video.likes?.length || 0}
            </Button>
            <Button onClick={() => handleReaction("dislike")}>
              {disliked ? <ThumbDownIcon /> : <ThumbDownOffAltOutlinedIcon />} Dislike
            </Button>
            <Button onClick={handleShare}>
              <ReplyOutlinedIcon /> {copied ? "Link copied!" : "Share"}
            </Button>
          </Buttons>
        </Details>
        <Hr />
        <Channel>
          <ChannelInfo>
            <ChannelImage src={channel.img || undefined} alt=""></ChannelImage>
            <ChannelDetail>
              <ChannelName>{channel.name}</ChannelName>
              <ChannelCounter>{channel.subscribers ?? 0} subscribers</ChannelCounter>
              <Description>{video.desc}</Description>
            </ChannelDetail>
          </ChannelInfo>
          {!isOwnChannel && (
            <Subscribe onClick={handleSubscribe}>
              {isSubscribed ? "SUBSCRIBED" : "SUBSCRIBE"}
            </Subscribe>
          )}
        </Channel>
        <Hr />

        <Comments videoId={video._id} videoOwnerId={video.userId} />
      </Content>
      <Recommendation tags={video.tags} currentId={video._id} />
    </Container>
  );
};

export default Video;
