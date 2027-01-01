import styled from "styled-components";
import { useSearchParams } from "react-router-dom";

// Sign-in and sign-up happen on Amazon Cognito's pages (email + password, or
// Google). These buttons start that flow on the server (/api/auth/login), which
// redirects back to the app once the user is signed in.

const Container = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: calc(100dvh - 56px - 96px);
  color: ${({ theme }) => theme.text};
`;

const Wrapper = styled.div`
  display: flex;
  align-items: center;
  flex-direction: column;
  background-color: ${({ theme }) => theme.bgLighter};
  border: 1px solid ${({ theme }) => theme.soft};
  border-radius: 16px;
  padding: 32px clamp(20px, 6vw, 48px);
  gap: 14px;
  width: 100%;
  max-width: 400px;
`;

const Title = styled.h1`
  font-size: 24px;
`;

const SubTitle = styled.p`
  font-size: 14px;
  color: ${({ theme }) => theme.textSoft};
  text-align: center;
`;

const Button = styled.a`
  width: 100%;
  border-radius: 999px;
  padding: 12px 20px;
  background-color: ${({ $primary }) => ($primary ? "#065fd4" : "transparent")};
  border: 1px solid ${({ $primary, theme }) => ($primary ? "#065fd4" : theme.soft)};
  color: ${({ $primary, theme }) => ($primary ? "#fff" : theme.text)};
  font-weight: 500;
  text-align: center;
  text-decoration: none;
  cursor: pointer;
`;

const ErrorBox = styled.div`
  width: 100%;
  padding: 8px 10px;
  border-radius: 3px;
  font-size: 13px;
  background-color: rgba(255, 0, 0, 0.1);
  color: #d33;
`;

const Hr = styled.hr`
  margin: 6px 0;
  border: 0.5px solid ${({ theme }) => theme.soft};
  width: 100%;
`;

const errorText = {
  access_denied: "Sign-in was cancelled.",
  email_not_verified: "Please verify your email address first.",
  expired: "That sign-in took too long or was already used. Please try again.",
};

const SignIn = () => {
  const [params] = useSearchParams();
  const error = params.get("error");

  return (
    <Container>
      <Wrapper>
        <Title>Sign in</Title>
        <SubTitle>to continue to Streamly</SubTitle>
        {error && <ErrorBox>{errorText[error] || "Sign-in failed. Please try again."}</ErrorBox>}
        <Button $primary href="/api/auth/login">
          Sign in
        </Button>
        <Hr />
        <SubTitle>New to Streamly?</SubTitle>
        <Button href="/api/auth/login?screen=signup">Create account</Button>
        <SubTitle>You can also continue with Google on the next page.</SubTitle>
      </Wrapper>
    </Container>
  );
};

export default SignIn;
