
import React, { useState } from "react";
import { X } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export const AuthModal = ({ isOpen, onClose, onAuthenticated }) => {
  const { login, register, verifyOTP } = useAuth();

  const [mode, setMode] = useState("login");
  const [step, setStep] = useState("details");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const resetRegistration = () => {
    setStep("details");
    setOtp("");
    setName("");
    setEmail("");
    setPassword("");
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (mode === "register" && step === "details") {
        await register({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
        });

        setStep("otp");
        setOtp("");
      } else if (mode === "register" && step === "otp") {
        await verifyOTP({
          email: email.trim().toLowerCase(),
          otp,
        });

        resetRegistration();
        setMode("login");

        onAuthenticated?.();
        onClose();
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

  return (
    <div className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="relative w-full max-w-md bg-[#16221C] border border-white/10 rounded-2xl p-7 shadow-2xl">

        <button
          type="button"
          onClick={onClose}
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
              : step === "details"
              ? "Create your traveller account."
              : "Verify your email address."}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">

          {mode === "register" && step === "details" && (
            <input
              type="text"
              placeholder="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full bg-[#111A15] border border-white/10 rounded-lg px-4 py-3 text-[#FAF8F2] outline-none focus:border-[#A3B899]"
            />
          )}

          <input
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            readOnly={mode === "register" && step === "otp"}
            className="w-full bg-[#111A15] border border-white/10 rounded-lg px-4 py-3 text-[#FAF8F2] outline-none focus:border-[#A3B899] read-only:opacity-70"
          />

          {mode === "register" && step === "details" && (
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

          {mode === "register" && step === "otp" && (
            <>
              <p className="text-sm text-[#D5CEBF] text-center">
                We sent a verification code to {email}.
                Please check your inbox.
              </p>

              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="Enter 6-digit OTP"
                value={otp}
                onChange={(e) =>
                  setOtp(
                    e.target.value.replace(/\D/g, "").slice(0, 6)
                  )
                }
                maxLength={6}
                required
                className="w-full bg-[#111A15] border border-white/10 rounded-lg px-4 py-3 text-center tracking-[0.5em] text-xl text-[#FAF8F2] outline-none focus:border-[#A3B899]"
              />

              <p className="text-xs text-[#8E9A92] text-center">
                OTP expires in 5 minutes.
                If it expires, start registration again.
              </p>
            </>
          )}

          {error && (
            <p className="text-red-400 text-sm text-center">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={
              loading ||
              (mode === "register" &&
                step === "otp" &&
                otp.length !== 6)
            }
            className="w-full py-3 bg-[#FAF8F2] text-[#111A15] rounded-full text-xs font-semibold uppercase tracking-widest hover:bg-[#E8DFC5] transition-colors disabled:opacity-50"
          >
            {loading
              ? "Please wait..."
              : mode === "login"
              ? "Login"
              : step === "details"
              ? "Send Verification OTP"
              : "Verify OTP & Create Account"}
          </button>
        </form>

        {mode === "register" && step === "otp" && (
          <div className="text-center mt-4">
            <button
              type="button"
              onClick={resetRegistration}
              className="text-sm text-[#E8DFC5] hover:text-white underline underline-offset-4"
            >
              Start registration again
            </button>
          </div>
        )}

        {step === "details" && (
          <div className="text-center mt-6 text-sm text-[#8E9A92]">
            {mode === "login"
              ? "New to ENROUTE? "
              : "Already have an account? "}

            <button
              type="button"
              onClick={() => {
                setMode(mode === "login" ? "register" : "login");
                setStep("details");
                setError("");
                setOtp("");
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
