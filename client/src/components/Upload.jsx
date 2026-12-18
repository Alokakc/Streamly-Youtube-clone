import React, { useState } from "react";
import styled from "styled-components";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import api, { getErrorMessage } from "../api";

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

const MAX_VIDEO_MB = 500;
const MAX_IMAGE_MB = 5;

const Upload = ({ setOpen }) => {
  const [img, setImg] = useState(null);
  const [video, setVideo] = useState(null);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [tags, setTags] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  const validate = () => {
    if (!video || !img || !title.trim() || !desc.trim()) {
      return "Please fill all fields and choose a video and a thumbnail.";
    }
    if (!video.type.startsWith("video/")) return "The video file must be a video.";
    if (!img.type.startsWith("image/")) return "The thumbnail must be an image.";
    if (video.size > MAX_VIDEO_MB * 1024 * 1024) return `Videos must be under ${MAX_VIDEO_MB} MB.`;
    if (img.size > MAX_IMAGE_MB * 1024 * 1024) return `Thumbnails must be under ${MAX_IMAGE_MB} MB.`;
    return null;
  };

  const handleUpload = async () => {
    const problem = validate();
    if (problem) {
      alert(problem);
      return;
    }

    setIsLoading(true);
    try {
      // Step 1: ask the server for short-lived S3 upload URLs
      const presignedRes = await api.post("/videos/generate-presigned-urls", {
        videoName: video.name,
        imageName: img.name,
        videoType: video.type,
        imageType: img.type,
        videoSize: video.size,
        imageSize: img.size,
      });
      const { videoUrl, imageUrl, videoKey, imageKey } = presignedRes.data;

      // Step 2: upload both files straight to S3 (plain axios: no cookies to AWS)
      await Promise.all([
        axios.put(videoUrl, video, { headers: { "Content-Type": video.type } }),
        axios.put(imageUrl, img, { headers: { "Content-Type": img.type } }),
      ]);

      // Step 3: save the video's details
      const saveRes = await api.post("/videos/save", { title, desc, tags, videoKey, imageKey });

      setOpen(false);
      navigate(`/video/${saveRes.data.video._id}`);
    } catch (error) {
      console.error("Upload error:", error);
      alert(getErrorMessage(error, "Upload failed. Please try again."));
      setIsLoading(false);
    }
  };

  return (
    <Container>
      <Wrapper>
        <Close onClick={() => !isLoading && setOpen(false)}>
          <CloseOutlinedIcon />
        </Close>
        <Title>Upload a New Video</Title>
        <Label>Video (max {MAX_VIDEO_MB} MB):</Label>
        <Input type="file" accept="video/*" onChange={(e) => setVideo(e.target.files[0])} />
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
          placeholder="Separate the tags with commas, e.g. music, gaming"
          value={tags}
          onChange={(e) => setTags(e.target.value)}
        />
        <Label>Thumbnail image (max {MAX_IMAGE_MB} MB):</Label>
        <Input type="file" accept="image/*" onChange={(e) => setImg(e.target.files[0])} />
        <Button onClick={handleUpload} disabled={isLoading}>
          {isLoading ? "Uploading..." : "Upload"}
        </Button>
      </Wrapper>
    </Container>
  );
};

export default Upload;
