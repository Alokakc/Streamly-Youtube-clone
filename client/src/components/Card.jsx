import React, { useEffect, useState } from "react";
import styled from "styled-components";
import { Link } from "react-router-dom";
import { format } from "timeago.js";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import { useSelector } from "react-redux";
import api, { getErrorMessage } from "../api";

const Container = styled.div`
  width: 360px;
  margin-bottom: ${(props) => (props.type === "small" ? "10px" : "46px")};
  display: ${(props) => props.type === "small" && "flex"};
  gap: 10px;

  @media (max-width: 1400px) {
    width: 300px;
    margin-bottom: 23px;
  }
`;

const Image = styled.img`
  width: ${(props) => (props.type === "small" ? "190px" : "300px")};
  height: ${(props) => (props.type === "small" ? "120px" : "182px")};
  background-color: #999;
  flex: 1;
  cursor: pointer;
`;

const Details = styled.div`
  display: flex;
  margin-top: ${(props) => props.type !== "small" && "16px"};
  gap: 12px;
  flex: 1;
`;

const ChannelImage = styled.img`
  height: 36px;
  width: 36px;
  border-radius: 50%;
  background-color: #999;
  display: ${(props) => props.type === "small" && "none"};
`;

const Title = styled.h1`
  font-size: 16px;
  font-weight: 500;
  color: ${({ theme }) => theme.text};
`;

const ChannelName = styled.h2`
  font-size: 14px;
  color: ${({ theme }) => theme.textSoft};
  margin: 9px 0px;
`;

const Info = styled.div`
  font-size: 14px;
  color: ${({ theme }) => theme.textSoft};
`;

const Texts = styled.div``;

const Wrapper = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex: 1;
`;

const Menu = styled.div`
  position: absolute;
  background-color: ${({ theme }) => theme.bg};
  border: 1px solid lightgray;
  padding: 5px 10px;
  color: ${({ theme }) => theme.text};
  top: 30px;
  right: 0;
  z-index: 10;
  box-shadow: 0px 2px 6px rgba(0, 0, 0, 0.2);
  cursor: pointer;
  border-radius: 3px;
`;

const IconWrapper = styled.div`
  position: relative;
  display: flex;
  align-items: center;
`;

const Card = ({ type, video, onDelete }) => {
  const [channel, setChannel] = useState({});
  const [imgUrl, setImgUrl] = useState("");
  const [showMenu, setShowMenu] = useState(false);
  const { currentUser } = useSelector((state) => state.user);

  // Only the uploader gets the delete option.
  const isOwner = currentUser?._id === video.userId;

  useEffect(() => {
    let cancelled = false;
    api
      .get(`/users/find/${video.userId}`)
      .then((res) => !cancelled && setChannel(res.data))
      .catch(() => {});
    api
      .get(`/videos/thumbnail/${video._id}`)
      .then((res) => !cancelled && setImgUrl(res.data.imgUrl))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [video._id, video.userId]);

  const handleDelete = async () => {
    setShowMenu(false);
    if (!window.confirm(`Delete "${video.title}"? This can't be undone.`)) return;
    try {
      await api.delete(`/videos/${video._id}`);
      onDelete?.(video._id);
    } catch (error) {
      alert(getErrorMessage(error, "Could not delete the video"));
    }
  };

  return (
    <Container type={type}>
      <Link to={`/video/${video._id}`} style={{ textDecoration: "none" }}>
        <Image type={type} src={imgUrl || undefined} alt={video.title} />
      </Link>
      <Wrapper>
        <Details type={type}>
          <ChannelImage type={type} src={channel.img || undefined} alt="" />
          <Texts>
            <Title>{video.title}</Title>
            <ChannelName>{channel.name}</ChannelName>
            <Info>
              {video.views} views • {format(video.createdAt)}
            </Info>
          </Texts>
        </Details>
        {isOwner && (
          <IconWrapper>
            <MoreVertIcon onClick={() => setShowMenu((prev) => !prev)} />
            {showMenu && <Menu onClick={handleDelete}>Delete</Menu>}
          </IconWrapper>
        )}
      </Wrapper>
    </Container>
  );
};

export default Card;
