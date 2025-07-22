import React, { useState } from "react";
import styled from "styled-components";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import axios from "axios";
import { useNavigate } from "react-router-dom";

const Container = styled.div`
  width: 100%;
  height: 100%;
  position: absolute;
  top: 0;
  left: 0;
  background-color: #000000a7;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
`;

const Wrapper = styled.div`
  width: 600px;
  height: 550px;
  background-color: ${({ theme }) => theme.bgLighter};
  color: ${({ theme }) => theme.text};
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  position: relative;
`;

const Close = styled.div`
  position: absolute;
  top: 20px;
  right: 20px;
  cursor: pointer;
`;

const Title = styled.h1`
  text-align: center;
`;

const Input = styled.input`
  border: 1px solid ${({ theme }) => theme.soft};
  color: ${({ theme }) => theme.text};
  border-radius: 3px;
  padding: 10px;
  background-color: transparent;
`;

const Desc = styled.textarea`
  border: 1px solid ${({ theme }) => theme.soft};
  color: ${({ theme }) => theme.text};
  border-radius: 3px;
  padding: 10px;
  background-color: transparent;
`;

const Button = styled.button`
  padding: 10px 20px;
  background-color: ${({ theme }) => theme.soft};
  border: none;
  color: ${({ theme }) => theme.textSoft};
  border-radius: 3px;
  font-weight: 500;
  cursor: pointer;
`;

const Label = styled.label`
  font-size: 14px;
`;

const Upload = ({ setOpen }) => {
  const [img, setImg] = useState(null);
  const [video, setVideo] = useState(null);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [tags, setTags] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleTags = (e) => {
    setTags(e.target.value);
  };

  const handleUpload = async () => {
    if (!video || !img || !title || !desc) {
      alert("Please fill all fields and upload required files.");
      return;
    }

    setIsLoading(true);

  try {
    // Step 1: Get presigned URLs
    const presignedRes = await axios.post(
      "http://localhost:5001/api/videos/generate-presigned-urls",
      {
        videoName: video.name,
        imageName: img.name,
        videoType: video.type,
        imageType: img.type,
      },
      { withCredentials: true }
    );

    const { videoUrl, imageUrl, videoKey, imageKey } = presignedRes.data;

    // Step 2: Upload to S3 directly
    await Promise.all([
      axios.put(videoUrl, video, {
        headers: { "Content-Type": video.type },
      }),
      axios.put(imageUrl, img, {
        headers: { "Content-Type": img.type },
      }),
    ]);

    const response = await axios.post(
      "http://localhost:5001/api/videos/save",
      {
        title,
        desc,
        tags,
        videoKey,
        imageKey,
      },
      { withCredentials: true }
    );

    setIsLoading(false);
    setOpen(false);
  } catch (error) {
    setIsLoading(false);
    console.error("❌ Upload error:", error);
  }
};

  return (
    <Container>
      <Wrapper>
        <Close onClick={() => setOpen(false)}>
          <CloseOutlinedIcon />
        </Close>
        <Title>Upload a New Video</Title>
        <Label>Video:</Label>
        <Input
          type="file"
          accept="video/*"
          onChange={(e) => {
            setVideo(e.target.files[0]);
          }}
        />
        <Input
          type="text"
          placeholder="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <Desc
          placeholder="Description"
          rows={8}
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
        />
        <Input
          type="text"
          placeholder="Separate the tags with commas."
          value={tags}
          onChange={handleTags}
        />
        <Label>Image:</Label>
        <Input
          type="file"
          accept="image/*"
          onChange={(e) => {
            setImg(e.target.files[0]);
          }}
        />
        <Button onClick={handleUpload} disabled={isLoading}>
          {isLoading ? "Uploading..." : "Upload"}
        </Button>
      </Wrapper>
    </Container>
  );
};

export default Upload;
