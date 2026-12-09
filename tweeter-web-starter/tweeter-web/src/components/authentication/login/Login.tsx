import "./Login.css";
import { useRef } from "react";
import { LoginPresenter } from "../../../presenter/LoginPresenter";
import { Link } from "react-router-dom";
import AuthenticationFormLayout from "../AuthenticationFormLayout";
import AuthenticationFields from "../AuthenticationFields";
import { submitOnEnter, useAuthenticationForm } from "../useAuthenticationForm";

interface Props {
  originalUrl?: string;
  presenter?: LoginPresenter;
}

const Login = (props: Props) => {
  const {
    alias, setAlias, password, setPassword, rememberMe, setRememberMe, isLoading, listener,
  } = useAuthenticationForm();

  const presenterRef = useRef<LoginPresenter | null>(null);
  if (!presenterRef.current) {
    presenterRef.current = props.presenter ?? new LoginPresenter(listener);
  }

  const checkSubmitButtonStatus = (): boolean => {
    return !alias || !password;
  };

  const doLogin = async () => {
    await presenterRef.current!.doLogin(
      props.originalUrl ?? null,
      alias,
      password,
      rememberMe,
    );
  };

  const loginOnEnter = submitOnEnter(checkSubmitButtonStatus, doLogin);

  const inputFieldFactory = () => {
    return (
      <AuthenticationFields
        keyDownFunction={loginOnEnter}
        setAlias={setAlias}
        setPassword={setPassword}
      />
    );
  };

  const switchAuthenticationMethodFactory = () => {
    return (
      <div className="mb-3">
        Not registered? <Link to="/register">Register</Link>
      </div>
    );
  };

  return (
    <AuthenticationFormLayout
      headingText="Please Sign In"
      submitButtonLabel="Sign in"
      oAuthHeading="Sign in with:"
      inputFieldFactory={inputFieldFactory}
      switchAuthenticationMethodFactory={switchAuthenticationMethodFactory}
      setRememberMe={setRememberMe}
      submitButtonDisabled={checkSubmitButtonStatus}
      isLoading={isLoading}
      submit={doLogin}
    />
  );
};

export default Login;
