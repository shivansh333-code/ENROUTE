import React, { useState } from "react";
import { X, Mail, Smartphone } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const field = "w-full bg-[#111A15] border border-white/15 rounded-lg px-4 py-3 text-[#FAF8F2] outline-none focus:border-[#A3B899]";
const link = "text-sm underline underline-offset-4 text-[#E8DFC5] hover:text-white disabled:opacity-50";

export const AuthModal = ({ isOpen, onClose, onAuthenticated }) => {
  const { login, register, verifyOTP, forgotPassword, resetPassword } = useAuth();
  const [mode, setMode] = useState("login");
  const [channel, setChannel] = useState("email");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  if (!isOpen) return null;
  const sms = channel === "sms";
  const signup = mode === "register";
  const forgot = mode === "forgot";
  const method = sms ? "SMS" : "email";

  function change(next, nextChannel = channel) {
    if (nextChannel !== channel) setAddress("");
    setChannel(nextChannel);
    setMode(next);
    setError(""); setNotice(""); setPassword(""); setOtp(""); setSent(false);
  }
  function close() {
    change("login", "email"); setAddress(""); setName(""); onClose();
  }
  async function submit(event) {
    event.preventDefault();
    if (loading) return;
    const contact = sms ? { channel, phone: address.trim() } : { channel, email: address.trim().toLowerCase() };
    setLoading(true); setError(""); setNotice("");
    try {
      if (signup && !sent) {
        await register({ ...contact, name: name.trim(), password });
        setPassword(""); setSent(true);
      } else if (forgot && !sent) {
        await forgotPassword(contact);
        setSent(true);
      } else if (forgot) {
        await resetPassword({ ...contact, otp, newPassword: password });
        change("login"); setNotice("Password updated. Log in with your new password.");
      } else {
        if (signup) await verifyOTP({ ...contact, otp });
        else await login({ ...contact, password });
        close(); onAuthenticated?.();
      }
    } catch (err) {
      setError(err.response?.data?.message || "Please try again.");
    } finally { setLoading(false); }
  }

  return (
    <div className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="auth-heading" className="relative max-h-[90dvh] overflow-y-auto w-full max-w-md bg-[#16221C] border border-white/10 rounded-2xl p-7 shadow-2xl">
        <button type="button" aria-label="Close" disabled={loading} onClick={close} className="absolute top-5 right-5 text-[#8E9A92] hover:text-white"><X size={22} /></button>
        <div className="text-center mb-6">
          <p className="text-xs text-[#A3B899] tracking-[0.3em] uppercase mb-3">{signup ? "Create account" : forgot ? "Reset password" : "Welcome to"}</p>
          <h2 id="auth-heading" className="text-3xl font-serif text-[#FAF8F2] tracking-widest">ENROUTE</h2>
          <p className="text-sm text-[#C8D2C6] mt-3 break-words">{sent ? (forgot ? "If this account exists, check " : "Enter the code sent to ") + address + "." : signup ? "Choose where to receive your verification code." : "Use the same method you signed up with."}</p>
        </div>
        <form onSubmit={submit} className="space-y-4">
          {!sent && <>
            <div role="group" aria-label={signup ? "Verification method" : "Account method"} className="flex rounded-xl p-1 bg-[#0D1712] border border-white/10">
              {[["email", Mail, "Email"], ["sms", Smartphone, "Phone"]].map(([id, Icon, label]) => (
                <button key={id} disabled={loading} type="button" aria-pressed={channel === id} onClick={() => { if (channel !== id) change(mode, id); }}
                  className={"flex-1 py-2.5 flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors " + (channel === id ? "bg-[#E8DFC5] text-[#111A15]" : "text-[#C8D2C6] hover:bg-white/5")}>
                  <Icon size={16} aria-hidden="true" />{label}
                </button>
              ))}
            </div>
            {signup && <input className={field} placeholder="Your name" aria-label="Your name" autoComplete="name" disabled={loading} required value={name} onChange={e => setName(e.target.value)} />}
            <input className={field} type={sms ? "tel" : "email"} autoComplete={sms ? "tel" : "email"} placeholder={sms ? "Mobile number (+91…)" : "Email address"} aria-label={sms ? "Mobile number" : "Email address"} required disabled={loading} value={address} onChange={e => setAddress(e.target.value)} />
            {sms && (signup || forgot) && <p className="text-xs text-[#D5CEBF]">SMS trial supports verified test numbers only.{signup ? " Choose Email for other numbers." : ""}</p>}
          </>}
          {sent && <>
            <input className={field + " text-center tracking-[0.35em] text-xl"} aria-label={method + " verification code"} placeholder="6-digit code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" disabled={loading} required value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, "").slice(0,6))} />
            <p aria-live="polite" className="text-xs text-center text-[#C8D2C6]">{otp.length}/6 digits · {sms ? "SMS" : "Email"} code expires in 5 minutes</p>
          </>}
          {((!forgot && !sent) || (forgot && sent)) && <input className={field} type="password" required disabled={loading} autoComplete={signup || forgot ? "new-password" : "current-password"} minLength={signup || forgot ? 8 : 1} placeholder={forgot ? "New password (8+ characters)" : signup ? "Password (8+ characters)" : "Password"} aria-label={forgot ? "New password" : "Password"} value={password} onChange={e => setPassword(e.target.value)} />}
          {error && <p role="alert" className="text-sm text-center text-red-300">{error}</p>}
          {notice && <p role="status" className="text-sm text-center text-[#A3B899]">{notice}</p>}
          <button type="submit" disabled={loading || (sent && otp.length !== 6)} className="w-full py-3 bg-[#FAF8F2] text-[#111A15] rounded-full text-xs font-semibold uppercase tracking-widest hover:bg-[#E8DFC5] disabled:opacity-50">
            {loading ? "Please wait…" : sent ? (signup ? "Verify & create account" : "Reset password") : mode === "login" ? "Login" : sms ? "Send SMS code" : "Send email code"}
          </button>
        </form>
        <div className="text-center mt-5 space-y-4 text-sm text-[#D5CEBF]">
          {sent && <button className={link} disabled={loading} onClick={() => change(mode)}>Edit details or request another code</button>}
          {mode === "login" && <button className={link} disabled={loading} onClick={() => change("forgot")}>Forgot Password?</button>}
          <div>{mode === "login" ? "New to ENROUTE? " : "Already have an account? "}<button className={link} disabled={loading} onClick={() => change(mode === "login" ? "register" : "login")}>{mode === "login" ? "Register" : "Login"}</button></div>
        </div>
      </div>
    </div>
  );
};

export default AuthModal;
