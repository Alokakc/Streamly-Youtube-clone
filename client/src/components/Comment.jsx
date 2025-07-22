import axios from "axios";
import React, { useEffect, useState } from "react";
import styled from "styled-components";
import { format } from "timeago.js";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import { useSelector } from "react-redux";

const Container = styled.div`
  display: flex;
  gap: 10px;
  margin: 30px 0px;
  width: 100%;
`;

const Wrapper = styled.div`
  display: flex;
  justify-content: space-between;
  flex: 1;
`;

const Avater = styled.img`
  width: 50px;
  height: 50px;
  border-radius: 50%;
`;

const Details = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  color: ${({ theme }) => theme.text};
`;

const Name = styled.span`
  font-size: 13px;
  font-weight: 500;
`;

const Date = styled.span`
  font-size: 12px;
  font-weight: 400;
  color: ${({ theme }) => theme.textSoft};
  margin-left: 5px;
`;

const Text = styled.span`
  font-size: 14px;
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
`;

const Comment = ({ comment, onDelete }) => {
  const [channel, setChannel] = useState({});
  const [showMenu, setShowMenu] = useState(false);
  const { currentUser } = useSelector((state) => state.user);

  useEffect(() => {
    const fetchChannel = async () => {
      const res = await axios.get(
        `http://localhost:5001/api/users/find/${comment.userId}`,
        {},
        { withCredentials: true }
      );
      setChannel(res.data);
    };
    fetchChannel();
  }, [comment.userId]);

  const handleDelete = async () => {
    try {
      const res = await axios.delete(
        `http://localhost:5001/api/comments/${comment._id}`,
        { withCredentials: true }
      )
      onDelete();
    } catch (error) {
      console.log(error.message);
      alert("You can delete only your comments!!!");
    }
  }

  return (
    <Container>
      <Avater src={channel.img}></Avater>
      <Wrapper>
        <Details>
          <Name>
            {channel.name} <Date>{format(comment.createdAt)}</Date>
          </Name>
          <Text>{comment.desc}</Text>
        </Details>
        {currentUser && <IconWrapper>
          <MoreVertIcon onClick={() => setShowMenu((prev) => !prev)} />
          {showMenu && (
            <Menu onClick={handleDelete}>Delete</Menu>
          )}
        </IconWrapper>}
      </Wrapper>
    </Container>
  );
};

export default Comment;
