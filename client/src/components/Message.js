import styled from "styled-components";

// Centered text for loading, empty and error states.
const Message = styled.div`
  width: 100%;
  margin-top: 60px;
  text-align: center;
  color: ${({ theme }) => theme.textSoft};

  a {
    color: #3ea6ff;
  }
`;

export default Message;
