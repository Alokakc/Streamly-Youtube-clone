import { useEffect, useRef, useState } from "react";
import styled, { css } from "styled-components";
import { Link } from "react-router-dom";
import { format } from "timeago.js";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import { useSelector } from "react-redux";
import api, { getErrorMessage } from "../api";
import Avatar from "./Avatar";
import { media } from "../utils/media";

// type "small": thumbnail beside the text (recommendations next to a video).
// Otherwise: thumbnail on top, the grid decides the width.
const Container = styled.article`
  position: relative;
  min-width: 0;

  ${({ $small }) =>
    $small &&
    css`
      display: flex;
      gap: 8px;
    `}
`;

const Thumb = styled(Link)`
  display: block;
  position: relative;
  aspect-ratio: 16 / 9;
  border-radius: 12px;
  overflow: hidden;
  background-color: ${({ theme }) => theme.soft};

  ${({ $small }) =>
    $small &&
    css`
      flex: 0 0 168px;
      border-radius: 8px;
      align-self: flex-start;
    `}
  ${media.phone} {
    border-radius: ${({ $small }) => ($small ? "8px" : "0")};
  }
  @media (min-width: 540px) and (max-width: 699px) {
    border-radius: ${({ $small }) => ($small ? "8px" : "12px")};
  }

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transition: transform 0.2s ease;
  }
  ${media.hover} {
    &:hover img {
      transform: scale(1.03);
    }
  }
`;

const Details = styled.div`
  display: flex;
  gap: 12px;
  min-width: 0;
  flex: 1;
  padding-top: ${({ $small }) => ($small ? "0" : "12px")};

  ${media.phone} {
    padding-left: ${({ $small }) => ($small ? "0" : "12px")};
    padding-right: ${({ $small }) => ($small ? "0" : "4px")};
  }
  @media (min-width: 540px) and (max-width: 699px) {
    padding-left: 0;
  }
`;

const Texts = styled(Link)`
  flex: 1;
  min-width: 0;
  text-decoration: none;
`;

const Title = styled.h3`
  font-size: ${({ $small }) => ($small ? "14px" : "16px")};
  font-weight: 500;
  line-height: 1.4;
  color: ${({ theme }) => theme.text};
  /* at most two lines, then "…" */
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  overflow-wrap: anywhere;
`;

const Meta = styled.div`
  margin-top: 4px;
  font-size: ${({ $small }) => ($small ? "12px" : "14px")};
  line-height: 1.5;
  color: ${({ theme }) => theme.textSoft};
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const More = styled.div`
  position: relative;
  flex: 0 0 auto;
  align-self: flex-start;
`;

const MoreButton = styled.button`
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  margin: -6px -8px 0 0;

  ${media.phone} {
    margin-right: 0;
  }
  border: none;
  border-radius: 50%;
  background: none;
  color: ${({ theme }) => theme.text};
  cursor: pointer;

  &:active {
    background-color: ${({ theme }) => theme.soft};
  }
`;

const Dropdown = styled.button`
  position: absolute;
  top: 32px;
  right: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px;
  white-space: nowrap;
  border: none;
  border-radius: 10px;
  background-color: ${({ theme }) => theme.bgLighter};
  color: ${({ theme }) => theme.text};
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.35);
  font-size: 14px;
  cursor: pointer;
`;

const Card = ({ type, video, onDelete }) => {
  const small = type === "small";
  const [channel, setChannel] = useState({});
  const [imgUrl, setImgUrl] = useState("");
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef(null);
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

  // A tap outside closes the menu.
  useEffect(() => {
    if (!showMenu) return;
    const close = (e) => !menuRef.current?.contains(e.target) && setShowMenu(false);
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [showMenu]);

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

  const to = `/video/${video._id}`;
  const views = `${video.views} view${video.views === 1 ? "" : "s"}`;

  return (
    <Container $small={small}>
      <Thumb to={to} $small={small} aria-label={video.title}>
        {imgUrl && <img src={imgUrl} alt="" loading="lazy" />}
      </Thumb>
      <Details $small={small}>
        {!small && <Avatar src={channel.img} name={channel.name} size={36} />}
        <Texts to={to}>
          <Title $small={small}>{video.title}</Title>
          {small ? (
            <>
              <Meta $small>{channel.name}</Meta>
              <Meta $small style={{ marginTop: 0 }}>
                {views} • {format(video.createdAt)}
              </Meta>
            </>
          ) : (
            <Meta>
              {channel.name && `${channel.name} • `}
              {views} • {format(video.createdAt)}
            </Meta>
          )}
        </Texts>
        {isOwner && (
          <More ref={menuRef}>
            <MoreButton type="button" aria-label="More actions" onClick={() => setShowMenu((v) => !v)}>
              <MoreVertIcon fontSize="small" />
            </MoreButton>
            {showMenu && (
              <Dropdown type="button" onClick={handleDelete}>
                <DeleteOutlineIcon fontSize="small" /> Delete
              </Dropdown>
            )}
          </More>
        )}
      </Details>
    </Container>
  );
};

export default Card;
