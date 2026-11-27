import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/useAuthStore';
import { UserRole, User } from '@/types';
import {
  Shield,
  ShieldCheck,
  Users,
  UserCheck,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  Lock,
  Crown,
  KeyRound,
  Mail,
  Phone,
  RefreshCw,
  CheckCircle2,
  ExternalLink,
  Fingerprint,
  Bell,
  AlertCircle,
  HelpCircle,
  ChevronDown,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { dispatchRealOtp, playChime, requestNotificationPermission } from '@/services/otpService';

export function Login() {
  const { users, generateOtp, verifyOtp, authenticateWithCredentials } = useAuthStore();
  const navigate = useNavigate();

  // Mode: 'otp' | 'password'
  const [authMode, setAuthMode] = useState<'otp' | 'password'>('otp');

  // OTP Step: 'request' | 'verify'
  const [otpStep, setOtpStep] = useState<'request' | 'verify'>('request');

  // Inputs
  const [identifier, setIdentifier] = useState('rahulupadhyay0053@gmail.com');
  const [password, setPassword] = useState('admin');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);

  // Timer & loading
  const [countdown, setCountdown] = useState<number>(60);
  const [timerActive, setTimerActive] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [matchedUser, setMatchedUser] = useState<User | null>(null);
  const [notificationState, setNotificationState] = useState<NotificationPermission | null>(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : null
  );

  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Countdown timer effect
  useEffect(() => {
    let interval: any;
    if (timerActive && countdown > 0) {
      interval = setInterval(() => {
        setCountdown((prev) => prev - 1);
      }, 1000);
    } else if (countdown === 0) {
      setTimerActive(false);
    }
    return () => clearInterval(interval);
  }, [timerActive, countdown]);

  const handleEnableNotifications = async () => {
    const res = await requestNotificationPermission();
    setNotificationState(res);
    if (res === 'granted') {
      toast.success('Desktop Security Alerts Enabled', {
        description: 'Verification OTPs will now be delivered to your desktop notification center.',
      });
    } else {
      toast.info('Notifications not enabled', {
        description: 'You can still receive OTP via registered work email.',
      });
    }
  };

  const handleRequestOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!identifier.trim()) {
      toast.error('Please enter your registered Work Email or Mobile Number.');
      return;
    }

    setIsLoading(true);

    try {
      // 1. Generate secure OTP via Auth Store
      const res = generateOtp(identifier);

      if (!res.success || !res.user || !res.otp) {
        setIsLoading(false);
        playChime('error');
        toast.error(res.error || 'Failed to dispatch verification code.');
        return;
      }

      setMatchedUser(res.user);

      // 2. Dispatch REAL OTP via notification and secure channels
      await dispatchRealOtp({
        identifier,
        userName: res.user.name,
        userEmail: res.user.email,
        phone: res.user.phone,
        otp: res.otp,
      });

      setIsLoading(false);
      setOtpStep('verify');
      setCountdown(60);
      setTimerActive(true);
      setOtpDigits(['', '', '', '', '', '']);

      toast.success('Real Verification Code Dispatched!', {
        description: `Sent to ${res.user.email} (${res.user.phone}). Check your notifications or email. Valid for 5 minutes.`,
        duration: 6000,
      });

      setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 150);
    } catch {
      setIsLoading(false);
      playChime('error');
      toast.error('Network error dispatching OTP. Please try again.');
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;

    const newDigits = [...otpDigits];
    newDigits[index] = value.slice(-1);
    setOtpDigits(newDigits);

    if (value && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasteData = e.clipboardData.getData('text').trim();
    if (/^\d{6}$/.test(pasteData)) {
      const splitDigits = pasteData.split('');
      setOtpDigits(splitDigits);
      otpInputRefs.current[5]?.focus();
    }
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    const fullCode = otpDigits.join('');

    if (fullCode.length !== 6) {
      toast.error('Please enter the complete 6-digit verification code.');
      return;
    }

    setIsLoading(true);

    setTimeout(() => {
      const res = verifyOtp(identifier, fullCode);
      setIsLoading(false);

      if (!res.success || !res.user) {
        playChime('error');
        toast.error(res.error || 'Invalid verification code. Please check and try again.');
        setOtpDigits(['', '', '', '', '', '']);
        otpInputRefs.current[0]?.focus();
        return;
      }

      playChime('success');
      const role = res.user.role;
      toast.success(`Identity Verified! Welcome, ${res.user.name}.`, {
        description:
          role === 'sales_executive'
            ? 'Logged in with Sales Executive portal: Leads & BOQ access only.'
            : `Logged in as Studio ${role.replace('_', ' ').toUpperCase()}: Full Sovereign Access.`,
      });

      if (role === 'sales_executive') {
        navigate('/leads');
      } else {
        navigate('/');
      }
    }, 450);
  };

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    setTimeout(async () => {
      const res = authenticateWithCredentials(identifier, password);
      setIsLoading(false);

      if (!res.success || !res.user) {
        playChime('error');
        toast.error(res.error || 'Authentication failed. Please check credentials.');
        return;
      }

      // If user requires mandatory OTP verification (2FA):
      if (res.requiresOtp && res.otp) {
        setMatchedUser(res.user);
        setOtpStep('verify');
        setAuthMode('otp');
        setCountdown(60);
        setTimerActive(true);
        setOtpDigits(['', '', '', '', '', '']);

        await dispatchRealOtp({
          identifier,
          userName: res.user.name,
          userEmail: res.user.email,
          phone: res.user.phone,
          otp: res.otp,
        });

        toast.success('Credentials Verified! 2FA Security OTP Dispatched', {
          description: `Mandatory verification for ${res.user.name}. Code dispatched to ${res.user.email}.`,
          duration: 6000,
        });

        setTimeout(() => {
          otpInputRefs.current[0]?.focus();
        }, 150);
        return;
      }

      playChime('success');
      const role = res.user.role;
      toast.success(`Welcome back, ${res.user.name}!`, {
        description:
          role === 'sales_executive'
            ? 'Logged in with Sales Executive portal: Leads & BOQ access only.'
            : `Logged in as Studio ${role.replace('_', ' ').toUpperCase()}: Full Access.`,
      });

      if (role === 'sales_executive') {
        navigate('/leads');
      } else {
        navigate('/');
      }
    }, 350);
  };

  return (
    <div className="min-h-screen relative flex flex-col justify-between bg-[#060608] text-[#F3EFE9] select-none font-sans overflow-x-hidden">
      {/* 1. Grand Billion-Dollar Ambient Lighting & Mesh Grids */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {/* Radial Gold Flare centered at top */}
        <div className="absolute top-[-20%] left-1/2 -translate-x-1/2 w-[900px] h-[550px] bg-[radial-gradient(ellipse_at_center,rgba(212,175,55,0.20)_0%,rgba(212,175,55,0.05)_40%,transparent_70%)] filter blur-[50px]" />
        
        {/* Subtle geometric architectural pattern */}
        <div className="absolute inset-0 opacity-[0.08] bg-[radial-gradient(#D4AF37_1px,transparent_1px)] [background-size:28px_28px]" />

        {/* Diagonal Luxe Beams */}
        <div className="absolute top-0 left-1/4 w-[1px] h-full bg-gradient-to-b from-gold/30 via-gold/5 to-transparent opacity-40" />
        <div className="absolute top-0 right-1/4 w-[1px] h-full bg-gradient-to-b from-gold/30 via-gold/5 to-transparent opacity-40" />
      </div>

      {/* 2. Top Sovereign Micro-Bar */}
      <header className="relative z-10 w-full px-6 sm:px-12 py-4 flex items-center justify-between border-b border-gold/15 backdrop-blur-md bg-black/30 text-xs">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_#34d399]" />
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#C7BEAA]">
            EUS SOVEREIGN NODE: <strong className="text-white">PUNE HQ</strong>
          </span>
        </div>

        <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-full border border-gold/30 bg-gold/5 text-gold text-[10px] font-mono tracking-widest uppercase">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>REAL-TIME OTP ENCRYPTED VAULT</span>
        </div>

        <a
          href="https://www.eusinterior.in"
          target="_blank"
          rel="noopener noreferrer"
          className="text-gold hover:text-white font-mono text-[11px] tracking-wider uppercase transition-colors flex items-center gap-1.5"
        >
          <span>www.eusinterior.in</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      </header>

      {/* 3. Center Flagship Vault Portal */}
      <main className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-8 my-auto">
        <div className="w-full max-w-[500px] relative">
          {/* Ethereal Glow Behind Centerpiece */}
          <div className="absolute -inset-1 rounded-3xl bg-gradient-to-b from-gold/30 via-gold/10 to-transparent opacity-60 filter blur-xl" />

          {/* Main Floating Glass Vault Card */}
          <div className="relative rounded-3xl border border-gold/30 bg-[#0C0C10]/95 backdrop-blur-2xl p-7 sm:p-9 shadow-[0_24px_80px_-12px_rgba(0,0,0,0.95),0_0_50px_rgba(212,175,55,0.12)] space-y-6 overflow-hidden">
            {/* Top Border Hairline Shimmer */}
            <div className="absolute top-0 left-0 right-0 h-[1.5px] bg-gradient-to-r from-transparent via-gold to-transparent opacity-80" />

            {/* A. Brand Crest & Title Centered */}
            <div className="text-center space-y-3">
              <div className="inline-flex items-center justify-center relative group">
                <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-2xl bg-white border border-gold/50 flex items-center justify-center p-2.5 shadow-[0_0_30px_rgba(212,175,55,0.25)] ring-1 ring-gold/20 transition-transform duration-500 group-hover:scale-105">
                  <img src="/logo.png" alt="EUS Interior Logo" className="w-full h-full object-contain filter drop-shadow-[0_2px_8px_rgba(0,0,0,0.2)]" />
                </div>
                <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-gold text-ink flex items-center justify-center text-[10px] font-bold shadow-md">
                  ★
                </span>
              </div>

              <div>
                <h1 className="font-serif font-bold text-2xl sm:text-3xl tracking-wide uppercase text-white">
                  EUS INTERIOR
                </h1>
                <p className="text-[10px] sm:text-[11px] font-mono tracking-[0.24em] text-gold uppercase font-semibold mt-1">
                  Private Architectural Studio &amp; CRM Vault
                </p>
              </div>
            </div>

            {/* B. Verification Method Selector */}
            <div className="flex items-center rounded-xl p-1 bg-[#14141A] border border-gold/20 text-xs font-medium shadow-inner">
              <button
                type="button"
                onClick={() => {
                  setAuthMode('otp');
                  setOtpStep('request');
                }}
                className={cn(
                  'flex-1 py-2 rounded-lg transition-all font-semibold flex items-center justify-center gap-2 cursor-pointer',
                  authMode === 'otp'
                    ? 'bg-gradient-to-r from-[#ECC878] via-[#D4AF37] to-[#B88E28] text-ink font-bold shadow-md'
                    : 'text-[#A8A29A] hover:text-white'
                )}
              >
                <Fingerprint className="w-3.5 h-3.5" />
                <span>Real OTP Verification</span>
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('password')}
                className={cn(
                  'flex-1 py-2 rounded-lg transition-all font-semibold flex items-center justify-center gap-2 cursor-pointer',
                  authMode === 'password'
                    ? 'bg-gradient-to-r from-[#ECC878] via-[#D4AF37] to-[#B88E28] text-ink font-bold shadow-md'
                    : 'text-[#A8A29A] hover:text-white'
                )}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Executive Password (2FA)</span>
              </button>
            </div>

            {/* C. Primary Studio Account Direct Notice */}
            <div className="p-3 rounded-xl bg-gold/5 border border-gold/25 text-left flex items-start gap-2.5">
              <Shield className="w-4 h-4 text-gold shrink-0 mt-0.5" />
              <div className="text-[11px] text-[#C7BEAA] leading-relaxed">
                <span className="text-white font-semibold block">
                  Studio Admin: Rahul Upadhyay
                </span>
                <span>
                  Registered ID: <strong className="text-gold font-mono">rahulupadhyay0053@gmail.com</strong> • Phone: <strong className="text-white font-mono">+91 84211 19083</strong>
                </span>
              </div>
            </div>

            {/* D. REAL OTP AUTHENTICATION FLOW */}
            {authMode === 'otp' && (
              <div className="space-y-4 pt-1">
                {otpStep === 'request' ? (
                  /* STEP 1: Enter Email / Mobile */
                  <form onSubmit={handleRequestOtp} className="space-y-4">
                    <div className="space-y-1.5 text-left">
                      <label className="text-xs font-semibold text-white block">
                        Username, Work Email or 10-Digit Mobile Number *
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-gold absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          placeholder="e.g. admin, satyam, rahulupadhyay0053@gmail.com, or 8421119083"
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          className="w-full h-11 pl-10 pr-3 rounded-xl border border-border/80 bg-[#14141A] text-xs text-white placeholder:text-muted-text/50 focus:outline-none focus:border-gold focus:ring-1 focus:ring-gold font-mono"
                          required
                          autoFocus
                        />
                      </div>
                      <p className="text-[10px] text-muted-text font-mono">
                        A unique 6-digit cryptographic verification code will be dispatched to your registered address.
                      </p>
                    </div>

                    <button
                      type="submit"
                      disabled={isLoading}
                      className="btn-gold-luxe w-full py-3.5 rounded-xl text-sm font-bold shadow-gold-sm flex items-center justify-center gap-2 transition-all active:scale-[0.99] disabled:opacity-60 cursor-pointer"
                    >
                      {isLoading ? (
                        <RefreshCw className="w-4 h-4 animate-spin text-ink" />
                      ) : (
                        <>
                          <span>Dispatch Real 6-Digit OTP</span>
                          <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                        </>
                      )}
                    </button>
                  </form>
                ) : (
                  /* STEP 2: Verify 6-Digit OTP */
                  <form onSubmit={handleVerifyOtp} className="space-y-4 animate-in fade-in duration-200">
                    <div className="flex items-center justify-between pb-1">
                      <div className="text-left">
                        <p className="text-xs font-bold text-white">Enter 6-Digit Verification Code</p>
                        <p className="text-[11px] text-muted-text">
                          Dispatched to: <strong className="text-gold font-mono">{identifier}</strong>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setOtpStep('request')}
                        className="text-[11px] text-gold hover:underline flex items-center gap-1 font-semibold cursor-pointer"
                      >
                        <ArrowLeft className="w-3 h-3" />
                        <span>Change</span>
                      </button>
                    </div>

                    {/* 6 High-Contrast Gold Backlit Digit Slots */}
                    <div className="flex items-center justify-between gap-2" onPaste={handleOtpPaste}>
                      {otpDigits.map((digit, idx) => (
                        <input
                          key={idx}
                          ref={(el) => (otpInputRefs.current[idx] = el)}
                          type="text"
                          inputMode="numeric"
                          maxLength={1}
                          value={digit}
                          onChange={(e) => handleOtpChange(idx, e.target.value)}
                          onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                          className="w-11 sm:w-13 h-13 sm:h-14 text-center font-serif text-2xl font-bold rounded-xl border border-gold/40 bg-[#14141A] text-gold focus:outline-none focus:border-gold focus:ring-2 focus:ring-gold/50 transition-all shadow-[inset_0_2px_6px_rgba(0,0,0,0.8)]"
                        />
                      ))}
                    </div>

                    {/* Desktop Alert Toggle for Instant Passcode Receiving */}
                    <div className="p-2.5 rounded-xl bg-gold/10 border border-gold/30 flex items-center justify-between gap-2 text-left">
                      <div className="flex items-center gap-2">
                        <Bell className="w-4 h-4 text-gold shrink-0" />
                        <div>
                          <p className="text-[11px] text-white font-medium">Desktop Notification Delivery</p>
                          <p className="text-[9px] text-[#A8A29A]">Receive instant system alerts on your screen</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleEnableNotifications}
                        className="px-2.5 py-1 rounded-lg bg-gold/20 hover:bg-gold/30 text-gold border border-gold/40 text-[10px] font-mono font-bold transition-all cursor-pointer"
                      >
                        {notificationState === 'granted' ? 'Alerts Active ✓' : 'Enable Alerts'}
                      </button>
                    </div>

                    {/* Countdown Timer & Resend */}
                    <div className="flex items-center justify-between text-xs pt-1">
                      <span className="text-muted-text font-mono text-[11px]">
                        {timerActive ? (
                          <>Resend in <strong className="text-white">{countdown}s</strong></>
                        ) : (
                          'Code expired?'
                        )}
                      </span>
                      <button
                        type="button"
                        disabled={timerActive}
                        onClick={() => handleRequestOtp()}
                        className="text-xs text-gold font-semibold hover:underline disabled:text-muted-text disabled:no-underline cursor-pointer"
                      >
                        Resend Code
                      </button>
                    </div>

                    <button
                      type="submit"
                      disabled={isLoading}
                      className="btn-gold-luxe w-full py-3.5 rounded-xl text-sm font-bold shadow-gold-sm flex items-center justify-center gap-2 transition-all active:scale-[0.99] disabled:opacity-60 cursor-pointer"
                    >
                      {isLoading ? (
                        <RefreshCw className="w-4 h-4 animate-spin text-ink" />
                      ) : (
                        <>
                          <ShieldCheck className="w-4 h-4 text-ink" />
                          <span>Verify Identity &amp; Unlock CRM</span>
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* E. PASSWORD + MANDATORY 2FA FLOW */}
            {authMode === 'password' && (
              <form onSubmit={handlePasswordLogin} className="space-y-4 pt-1 text-left">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-white block">Username, Work Email or Phone</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-gold absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="e.g. admin or satyam or rahulupadhyay0053@gmail.com"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      className="w-full h-11 pl-10 pr-3 rounded-xl border border-border/80 bg-[#14141A] text-xs text-white placeholder:text-muted-text/50 focus:outline-none focus:border-gold focus:ring-1 focus:ring-gold font-mono"
                      required
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-white block">Security PIN / Password</label>
                    <span className="text-[10px] text-gold font-mono">2FA OTP Mandatory</span>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-gold absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full h-11 pl-10 pr-3 rounded-xl border border-border/80 bg-[#14141A] text-xs text-white focus:outline-none focus:border-gold focus:ring-1 focus:ring-gold font-mono"
                      required
                    />
                  </div>
                  <p className="text-[10px] text-muted-text font-mono">
                    Default admin password: <code className="text-gold">admin</code>
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="btn-gold-luxe w-full py-3.5 rounded-xl text-sm font-bold shadow-gold-sm flex items-center justify-center gap-2 transition-all active:scale-[0.99] disabled:opacity-60 cursor-pointer"
                >
                  {isLoading ? (
                    <RefreshCw className="w-4 h-4 animate-spin text-ink" />
                  ) : (
                    <>
                      <span>Authenticate Credentials</span>
                      <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                    </>
                  )}
                </button>
              </form>
            )}

            {/* F. Collapsible Authorized Personnel Directory */}
            <details className="group pt-2 border-t border-border/40 text-left">
              <summary className="text-[11px] font-mono text-[#A8A29A] hover:text-gold cursor-pointer flex items-center justify-between py-1 transition-colors">
                <span className="flex items-center gap-1.5 font-semibold text-gold">
                  <Users className="w-3.5 h-3.5 text-gold" />
                  <span>Authorized Personnel Accounts ({users.length})</span>
                </span>
                <ChevronDown className="w-3.5 h-3.5 transition-transform group-open:rotate-180" />
              </summary>
              <div className="mt-2 space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {users.map((u) => (
                  <div
                    key={u.id}
                    className="p-2 rounded-lg bg-[#14141A] border border-border/60 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-semibold text-white">{u.name}</p>
                      <p className="text-[10px] font-mono text-gold">{u.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIdentifier(u.email);
                        setOtpStep('request');
                        setOtpDigits(['', '', '', '', '', '']);
                        toast.info(`Selected ${u.name}'s ID: ${u.email}`);
                      }}
                      className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-gold/15 text-gold hover:bg-gold/30 transition-colors border border-gold/30"
                    >
                      Use ID
                    </button>
                  </div>
                ))}
              </div>
            </details>
          </div>
        </div>
      </main>

      {/* 4. Bottom Prestige Showcase Bar */}
      <footer className="relative z-10 w-full px-6 sm:px-12 py-5 border-t border-gold/15 backdrop-blur-md bg-black/40 text-xs">
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-6 sm:gap-10 text-center sm:text-left">
            <div>
              <p className="font-serif text-lg font-bold text-gold-gradient tabular-nums">₹18.4 Cr</p>
              <p className="text-[10px] font-mono uppercase tracking-wider text-muted-text">Active Pipeline</p>
            </div>
            <div>
              <p className="font-serif text-lg font-bold text-white tabular-nums">48</p>
              <p className="text-[10px] font-mono uppercase tracking-wider text-muted-text">VIP Mandates</p>
            </div>
            <div>
              <p className="font-serif text-lg font-bold text-emerald-400 tabular-nums">100%</p>
              <p className="text-[10px] font-mono uppercase tracking-wider text-muted-text">2FA Security</p>
            </div>
          </div>

          <div className="text-center md:text-right font-mono text-[10px] text-muted-text space-y-0.5">
            <p className="text-[#C7BEAA]">VARDHAMAN MOONSTONE BUZZ • TATHAWADE • PUNE 411033</p>
            <p>© 2026 EUS INTERIOR ARCHITECTURAL DESIGN STUDIO • ALL RIGHTS RESERVED</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
