
import React, { useState } from "react";
import { X } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export const AuthModal = ({ isOpen, onClose, onAuthenticated }) => {
  const {
    login,
    register,
    verifyOTP,
    forgotPassword,
    resetPassword,
  } = useAuth();

  const [mode, setMode] = useState("login");
  const [step, setStep] = useState("details");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [smsOtp, setSmsOtp] = useState("");
  const [otp, setOtp] = useState("");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [availability, setAvailability] = useState("checking");
  const [retry, setRetry] = useState(0);
  React.useEffect(() => {
    if (!isOpen || mode !== "register" || step !== "details") return;
    const controller = new AbortController();
    setAvailability("checking");
    fetch("/api/auth/registration-status", { signal: controller.signal, cache: "no-store" })
      .then(response => {
        if (!response.ok) throw new Error("Unavailable");
        return response.json();
      })
      .then(({ available }) => {
        if (!controller.signal.aborted) setAvailability(available ? "ready" : "paused");
      })
      .catch(() => {
        if (!controller.signal.aborted) setAvailability("error");
      });
    return () => controller.abort();
  }, [isOpen, mode, step, retry]);

  if (!isOpen) return null;

  const clearMessages = () => setError("");

  const resetRegistration = () => {
    setSmsOtp("");
    setStep("details");
    setOtp("");
    setName("");
    setEmail("");
    setPhone("");
    setPassword("");
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (mode === "register" && step === "details") {
        setSmsOtp("");
        await register({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          password,
        });

        setStep("otp");
        setOtp("");
      } else if (mode === "register" && step === "otp") {
        await verifyOTP({
          email: email.trim().toLowerCase(),
          otp,
          smsOtp,
        });

        resetRegistration();
        setMode("login");
        onAuthenticated?.();
        onClose();
      } else if (mode === "forgot" && step === "details") {
        await forgotPassword({
          email: email.trim().toLowerCase(),
        });

        setStep("otp");
        setOtp("");
      } else if (mode === "forgot" && step === "otp") {
        await resetPassword({
          email: email.trim().toLowerCase(),
          otp,
          newPassword,
        });

        setMode("login");
        setStep("details");
        setOtp("");
        setNewPassword("");
        setPassword("");
        setError("Password reset successfully. Please login.");
      } else {
        await login({
          email: email.trim().toLowerCase(),
          password,
        });

        setEmail("");
        setPassword("");
        onAuthenticated?.();
        onClose();
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const isRegistration = mode === "register";
  const isForgot = mode === "forgot";
  const isOTP = step === "otp";

  return (
    <div className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="relative max-h-[90dvh] overflow-y-auto w-full max-w-md bg-[#16221C] border border-white/10 rounded-2xl p-7 shadow-2xl">

        <button
          type="button"
          onClick={() => { resetRegistration(); setNewPassword(""); onClose(); }}
          className="absolute top-5 right-5 text-[#8E9A92] hover:text-white"
        >
          <X size={22} />
        </button>

        <div className="text-center mb-7">
          <p className="text-[#A3B899] text-xs uppercase tracking-[0.3em] mb-3">
            Welcome to
          </p>

          <h2 className="text-3xl font-serif text-[#FAF8F2] tracking-widest">
            ENROUTE
          </h2>

          <p className="text-sm text-[#8E9A92] mt-3">
            {mode === "login"
              ? "Continue your journey with us."
              : isRegistration
              ? isOTP
                ? "Verify your email and mobile number."
                : "Create your traveller account."
              : isOTP
              ? "Verify OTP and create a new password."
              : "Reset your account password."}
          </p>
        </div>

        {isRegistration && !isOTP && availability !== "ready" ? (
          <div role="status" className="text-center text-sm text-[#D5CEBF] space-y-4">
            <p>{availability === "checking" ? "Checking phone verification…"
              : availability === "paused" ? "Signups are paused until SMS verification is available. Existing users can still log in."
              : "We couldn't check signup availability. Please try again."}</p>
            {availability !== "checking" && (
              <button type="button" className="underline underline-offset-4" onClick={() => setRetry(n => n + 1)}>Check again</button>
            )}
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="space-y-4">

          {isRegistration && !isOTP && (
            <>
              <input
                type="text"
                placeholder="Your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full bg-[#111A15] border border-white/10 rounded-lg px-4 py-3 text-[#FAF8F2] outline-none focus:border-[#A3B899]"
              />

              <input
                type="tel"
                placeholder="Phone number (+91...)"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                className="w-full bg-[#111A15] border border-white/10 rounded-lg px-4 py-3 text-[#FAF8F2] outline-none focus:border-[#A3B899]"
              />
            </>
          )}

          <input
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            readOnly={isOTP}
            className="w-full bg-[#111A15] border border-white/10 rounded-lg px-4 py-3 text-[#FAF8F2] outline-none focus:border-[#A3B899] read-only:opacity-70"
          />

          {mode === "login" && (
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full bg-[#111A15] border border-white/10 rounded-lg px-4 py-3 text-[#FAF8F2] outline-none focus:border-[#A3B899]"
            />
          )}

          {isRegistration && !isOTP && (
            <input
              type="password"
              placeholder="Password (minimum 8 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              required
              className="w-full bg-[#111A15] border border-white/10 rounded-lg px-4 py-3 text-[#FAF8F2] outline-none focus:border-[#A3B899]"
            />
          )}

          {isOTP && (
            <>
              <p className="text-sm text-[#D5CEBF] text-center">
                {isRegistration
                  ? `Enter the email code for ${email} and the separate SMS code for ${phone}.`
                  : "Enter the reset code sent to your registered email."}
              </p>

              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="Email code"
                aria-label="Email verification code"
                value={otp}
                onChange={(e) =>
                  setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                maxLength={6}
                required
                className="w-full bg-[#111A15] border border-white/10 rounded-lg px-4 py-3 text-center tracking-[0.5em] text-xl text-[#FAF8F2] outline-none focus:border-[#A3B899]"
              />

              {isRegistration && (
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="SMS verification code"
                  placeholder="SMS code"
                  value={smsOtp}
                  onChange={(e) => setSmsOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  maxLength={6}
                  required
                  className="w-full bg-[#111A15] border border-white/10 rounded-lg px-4 py-3 text-center tracking-[0.5em] text-xl text-[#FAF8F2] outline-none focus:border-[#A3B899]"
                />
              )}

              {isForgot && (
                <input
                  type="password"
                  placeholder="New password (minimum 8 characters)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={8}
                  required
                  className="w-full bg-[#111A15] border border-white/10 rounded-lg px-4 py-3 text-[#FAF8F2] outline-none focus:border-[#A3B899]"
                />
              )}

              <p className="text-xs text-[#8E9A92] text-center">
                {isRegistration ? "Both codes expire in 5 minutes." : "Code expires in 5 minutes."}
              </p>
            </>
          )}

          {error && (
            <p className="text-sm text-center text-red-400">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={
              loading ||
              (isOTP && (otp.length !== 6 || (isRegistration && smsOtp.length !== 6)))
            }
            className="w-full py-3 bg-[#FAF8F2] text-[#111A15] rounded-full text-xs font-semibold uppercase tracking-widest hover:bg-[#E8DFC5] transition-colors disabled:opacity-50"
          >
            {loading
              ? "Please wait..."
              : mode === "login"
              ? "Login"
              : isRegistration
              ? isOTP
                ? "Verify both codes & Create Account"
                : "Send email and SMS codes"
              : isOTP
              ? "Verify OTP & Reset Password"
              : "Send Reset OTP"}
          </button>
        </form>
        )}

        {mode === "login" && (
          <div className="text-center mt-4">
            <button
              type="button"
              onClick={() => {
                setMode("forgot");
                setStep("details");
                setOtp("");
                setNewPassword("");
                clearMessages();
              }}
              className="text-sm text-[#E8DFC5] hover:text-white underline underline-offset-4"
            >
              Forgot Password?
            </button>
          </div>
        )}

        {isRegistration && isOTP && (
          <div className="text-center mt-4">
            <button
              type="button"
              onClick={() => { setStep("details"); setOtp(""); setSmsOtp(""); setError(""); }}
              className="text-sm text-[#E8DFC5] hover:text-white underline underline-offset-4"
            >
              Edit details or request new codes
            </button>
          </div>
        )}

        {!isOTP && (
          <div className="text-center mt-6 text-sm text-[#8E9A92]">
            {mode === "login"
              ? "New to ENROUTE? "
              : isRegistration
              ? "Already have an account? "
              : "Remembered your password? "}

            <button
              type="button"
              onClick={() => {
                setAvailability("checking");
                setMode(mode === "login" ? "register" : "login");
                setStep("details");
                setOtp("");
                setNewPassword("");
                setPassword("");
                setError("");
              }}
              className="text-[#E8DFC5] hover:text-white underline underline-offset-4"
            >
              {mode === "login" ? "Register" : "Login"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default AuthModal;
