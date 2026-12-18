import React, { useState } from "react";
import styled from "styled-components";
import { useDispatch, useSelector } from "react-redux";
import { loginFailure, loginStart, loginSuccess } from "../redux/userSlice";
import { auth, provider } from "../firebase";
import { signInWithPopup } from "firebase/auth";
import { useNavigate } from "react-router-dom";
import api, { getErrorMessage } from "../api";

const Container = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 90vh;
  color: ${({ theme }) => theme.text};
  @media (max-width: 1400px) {
    height: 100vh;
    margin-top: 40px;
  }
`;

const Wrapper = styled.div`
  display: flex;
  align-items: center;
  flex-direction: column;
  background-color: ${({ theme }) => theme.bgLighter};
  border: 1px solid ${({ theme }) => theme.soft};
  padding: 20px 50px;
  gap: 10px;
  width: 350px;
`;

const Title = styled.h1`
  font-size: 24px;
`;

const SubTitle = styled.h2`
  font-size: 20px;
  font-weight: 300;
`;

const Input = styled.input`
  border: 1px solid ${({ theme }) => theme.soft};
  border-radius: 3px;
  padding: 10px;
  background-color: transparent;
  width: 100%;
  color: ${({ theme }) => theme.text};
`;

const Button = styled.button`
  border-radius: 3px;
  border: none;
  padding: 10px 20px;
  background-color: ${({ theme }) => theme.soft};
  color: ${({ theme }) => theme.text};
  cursor: pointer;
  display: flex;
  text-align: center;
  justify-content: center;
  gap: 5px;
`;

const GoogleButtonText = styled.div`
  font-size: 14px;
  font-weight: 500;
  color: ${({ theme }) => theme.text};
  padding-top: 4px;
`;

const ButtonHolder = styled.div`
  display: flex;
  gap: 10px;
`;

const More = styled.div`
  display: flex;
  margin-top: 10px;
  font-size: 12px;
  color: ${({ theme }) => theme.text};
`;

const Links = styled.div`
  margin-left: 50px;
`;

const Link = styled.span`
  margin-left: 30px;
`;

const Hr = styled.hr`
  margin: 15px 0; /* 0.9375rem = 15px */
  border: 0.5px solid ${({ theme }) => theme.soft}; /* 0.03125rem = 0.5px */
  width: 100%;
`;

const SignIn = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { loading } = useSelector((state) => state.user);

  // for signin
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // for signup
  const [registeredName, setRegisteredName] = useState("");
  const [registeredEmail, setRegisteredEmail] = useState("");
  const [registeredPassword, setRegisteredPassword] = useState("");

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword) {
      alert("Please enter your email and password.");
      return;
    }
    dispatch(loginStart());
    try {
      const res = await api.post("/auth/signin", {
        email: loginEmail,
        password: loginPassword,
      });
      dispatch(loginSuccess(res.data));
      navigate("/");
    } catch (error) {
      dispatch(loginFailure());
      alert(getErrorMessage(error, "Sign in failed"));
    }
  };

  const signInWithGoogle = async () => {
    dispatch(loginStart());
    try {
      const result = await signInWithPopup(auth, provider);
      // Send Google's signed ID token; the server verifies it before trusting the email.
      const idToken = await result.user.getIdToken();
      const res = await api.post("/auth/google", { idToken });
      dispatch(loginSuccess(res.data));
      navigate("/");
    } catch (error) {
      dispatch(loginFailure());
      if (error?.code !== "auth/popup-closed-by-user") {
        alert(getErrorMessage(error, "Google sign in failed"));
      }
    }
  };

  const clearSignInForm = () => {
    setLoginEmail("");
    setLoginPassword("");
  };

  const clearSignUpForm = () => {
    setRegisteredName("");
    setRegisteredEmail("");
    setRegisteredPassword("");
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    try {
      await api.post("/auth/signup", {
        name: registeredName,
        email: registeredEmail,
        password: registeredPassword,
      });
      alert("Account created! You can sign in now.");
      setLoginEmail(registeredEmail);
      clearSignUpForm();
    } catch (error) {
      alert(getErrorMessage(error, "Sign up failed"));
    }
  };

  return (
    <Container>
      <Wrapper>
        <Title>Sign In</Title>
        <Input
          placeholder="email"
          value={loginEmail}
          onChange={(e) => setLoginEmail(e.target.value)}
        />
        <Input
          type="password"
          value={loginPassword}
          placeholder="password"
          onChange={(e) => setLoginPassword(e.target.value)}
        />
        <ButtonHolder>
          <Button onClick={handleLogin} disabled={loading}>
            {loading ? "Signing in..." : "Sign In"}
          </Button>
          <Button onClick={clearSignInForm}>Clear</Button>
        </ButtonHolder>
        <Hr/>
        <Button onClick={signInWithGoogle} disabled={loading}>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            x="0px"
            y="0px"
            width="25"
            height="25"
            viewBox="0 0 48 48"
          >
            <path
              fill="#FFC107"
              d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12c0-6.627,5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24c0,11.045,8.955,20,20,20c11.045,0,20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z"
            ></path>
            <path
              fill="#FF3D00"
              d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z"
            ></path>
            <path
              fill="#4CAF50"
              d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36c-5.202,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z"
            ></path>
            <path
              fill="#1976D2"
              d="M43.611,20.083H42V20H24v8h11.303c-0.792,2.237-2.231,4.166-4.087,5.571c0.001-0.001,0.002-0.001,0.003-0.002l6.19,5.238C36.971,39.205,44,34,44,24C44,22.659,43.862,21.35,43.611,20.083z"
            ></path>
          </svg>
          <GoogleButtonText>Signin with Google</GoogleButtonText>
        </Button>
        <Hr/>
        <Title>Sign Up</Title>
        <Input
          placeholder="username"
          value={registeredName}
          onChange={(e) => setRegisteredName(e.target.value)}
        />
        <Input
          placeholder="email"
          value={registeredEmail}
          onChange={(e) => setRegisteredEmail(e.target.value)}   
        />
        <Input
          type="password"
          placeholder="password"
          value={registeredPassword}
          onChange={(e) => setRegisteredPassword(e.target.value)}
        />
        <ButtonHolder>
          <Button onClick={handleSignup}>Sign Up</Button>
          <Button onClick={clearSignUpForm}>Clear</Button>
        </ButtonHolder>
      </Wrapper>
      <More>
        English(USA)
        <Links>
          <Link>Help</Link>
          <Link>Privacy</Link>
          <Link>Terms</Link>
        </Links>
      </More>
    </Container>
  );
};

export default SignIn;
