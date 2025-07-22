import React, { useEffect, useState } from "react";
import styled from "styled-components";
import Comment from "./Comment";
import { useSelector } from "react-redux";
import axios from "axios";

const Container = styled.div``;

const NewComment = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
`;

const Avater = styled.img`
  width: 50px;
  height: 50px;
  border-radius: 50%;
`;

const Input = styled.input`
  padding: 10px;
  border: none;
  border-bottom: 1px solid ${({ theme }) => theme.soft};
  background-color: transparent;
  outline: none;
  width: 100%;
  color: ${({ theme }) => theme.text};
`;

const Button = styled.button`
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

const Comments = ({ videoId }) => {
  const { currentUser } = useSelector((state) => state.user);
  const [comments, setComments] = useState([]);
  const [desc, setDesc] = useState("");

  const fetchComments = async () => {
    try {
      const res = await axios.get(
        `http://localhost:5001/api/comments/${videoId}`
      );
      setComments(res.data);
    } catch (error) {}
  };

  useEffect(() => {
    fetchComments();
  }, [videoId]);

  const handleComment = async () => {
    if (!currentUser) {
      alert("Either token is invalid or expired!!! Please login again.");
    }
    try {
      const res = await axios.post(
        `http://localhost:5001/api/comments`,
        {
          desc,
          videoId,
        },
        { withCredentials: true }
      );
    } catch (error) {}
    setDesc("");
    fetchComments(); 
  };

  return (
    <Container>
      <NewComment>
        <Avater src={currentUser?.img}></Avater>
        <Input
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          placeholder="Add a comment..."
        ></Input>
        <Button onClick={handleComment}>Comment</Button>  
      </NewComment>
      {comments.map((comment) => {
        return <Comment key={comment._id} comment={comment} onDelete={fetchComments}/>;
      })}
    </Container>
  );
};

export default Comments;
