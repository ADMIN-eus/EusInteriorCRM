import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/useAuthStore';
import {
  Lock,
  User as UserIcon,
  Eye,
  EyeOff,
  LogIn,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  Building2,
  Phone,
} from 'lucide-react';
import { toast } from 'sonner';
import { playChime } from '@/services/otpService';

export function Login() {
  const { loginWithPassword, isAuthenticated, currentUser } = useAuthStore();
  const navigate = useNavigate();

  // Inputs: ONLY Username and Password (empty by default for secure access)
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // If already authenticated with a valid session, redirect away from login
  React.useEffect(() => {
    if (isAuthenticated && currentUser) {
      if (currentUser.role === 'sales_executive') {
        navigate('/leads', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    }
  }, [isAuthenticated, currentUser, navigate]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!username.trim()) {
      toast.error('Please enter your username.');
      return;
    }

    if (!password.trim()) {
      toast.error('Please enter your password.');
      return;
    }

    setIsLoading(true);

    setTimeout(() => {
      const res = loginWithPassword(username.trim(), password);
      setIsLoading(false);

      if (!res.success || !res.user) {
        playChime('error');
        toast.error(res.error || 'Invalid username or password. Please try again.');
        return;
      }

      playChime('success');
      const role = res.user.role;
      toast.success(`Welcome back, ${res.user.name}!`, {
        description: `Signed in as ${role === 'sales_executive' ? 'Sales Executive' : role === 'admin' ? 'Studio Admin' : role.toUpperCase()}.`,
      });

      if (role === 'sales_executive') {
        navigate('/leads');
      } else {
        navigate('/');
      }
    }, 300);
  };

  return (
    <div className="min-h-screen relative flex flex-col justify-between bg-[#060608] text-[#F3EFE9] select-none font-sans overflow-x-hidden">
      {/* 1. Ambient Lighting & Mesh Grids */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {/* Radial Gold Flare centered at top */}
        <div className="absolute top-[-20%] left-1/2 -translate-x-1/2 w-[900px] h-[550px] bg-[radial-gradient(ellipse_at_center,rgba(212,175,55,0.18)_0%,rgba(212,175,55,0.04)_40%,transparent_70%)] filter blur-[50px]" />
        
        {/* Subtle geometric architectural pattern */}
        <div className="absolute inset-0 opacity-[0.06] bg-[radial-gradient(#D4AF37_1px,transparent_1px)] [background-size:28px_28px]" />

        {/* Diagonal Luxe Beams */}
        <div className="absolute top-0 left-1/4 w-[1px] h-full bg-gradient-to-b from-gold/30 via-gold/5 to-transparent opacity-40" />
        <div className="absolute top-0 right-1/4 w-[1px] h-full bg-gradient-to-b from-gold/30 via-gold/5 to-transparent opacity-40" />
      </div>

      {/* 2. Top Header Bar */}
      <header className="relative z-10 w-full px-6 sm:px-12 py-4 flex items-center justify-between border-b border-gold/15 backdrop-blur-md bg-black/30 text-xs">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_#34d399]" />
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#C7BEAA]">
            EUS ARCHITECTURAL STUDIO: <strong className="text-white">PUNE HQ</strong>
          </span>
        </div>

        <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full border border-gold/30 bg-gold/5 text-gold text-[10px] font-mono tracking-widest uppercase">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>OFFICIAL CRM PORTAL</span>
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

      {/* 3. Center Login Card (ONLY Username and Password) */}
      <main className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-8 my-auto">
        <div className="w-full max-w-[420px] relative">
          {/* Ethereal Glow Behind Centerpiece */}
          <div className="absolute -inset-1 rounded-3xl bg-gradient-to-b from-gold/30 via-gold/10 to-transparent opacity-60 filter blur-xl" />

          {/* Main Floating Glass Vault Card */}
          <div className="relative rounded-3xl border border-gold/30 bg-[#0C0C10]/95 backdrop-blur-2xl p-7 sm:p-9 shadow-[0_24px_80px_-12px_rgba(0,0,0,0.95),0_0_50px_rgba(212,175,55,0.12)] space-y-6 overflow-hidden">
            {/* Top Border Hairline Shimmer */}
            <div className="absolute top-0 left-0 right-0 h-[1.5px] bg-gradient-to-r from-transparent via-gold to-transparent opacity-80" />

            {/* Brand Crest & Title Centered */}
            <div className="text-center space-y-3">
              <div className="inline-flex items-center justify-center relative group">
                <div className="w-20 h-20 rounded-2xl bg-white border border-gold/50 flex items-center justify-center p-2.5 shadow-[0_0_30px_rgba(212,175,55,0.25)] ring-1 ring-gold/20 transition-transform duration-500 group-hover:scale-105">
                  <img
                    src="/logo.png"
                    alt="EUS Interior Logo"
                    className="w-full h-full object-contain filter drop-shadow-[0_2px_8px_rgba(0,0,0,0.2)]"
                  />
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
                  Private Architectural Studio &amp; CRM Portal
                </p>
              </div>
            </div>

            {/* LOGIN FORM: ONLY USERNAME AND PASSWORD */}
            <form onSubmit={handleSubmit} className="space-y-4 pt-2 text-left">
              {/* Field 1: Username */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-white block">
                  Username
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-gold absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Enter your username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full h-11 pl-10 pr-3 rounded-xl border border-border/80 bg-[#14141A] text-xs text-white placeholder:text-muted-text/50 focus:outline-none focus:border-gold focus:ring-1 focus:ring-gold font-mono"
                    required
                    autoFocus
                  />
                </div>
              </div>

              {/* Field 2: Password */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-white block">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gold absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full h-11 pl-10 pr-10 rounded-xl border border-border/80 bg-[#14141A] text-xs text-white placeholder:text-muted-text/50 focus:outline-none focus:border-gold focus:ring-1 focus:ring-gold font-mono"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-text hover:text-white p-1 transition-colors"
                    title={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4 text-gold" /> : <Eye className="w-4 h-4 text-muted-text" />}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isLoading}
                className="btn-gold-luxe w-full py-3.5 rounded-xl text-sm font-bold shadow-gold-sm flex items-center justify-center gap-2 transition-all active:scale-[0.99] disabled:opacity-60 cursor-pointer mt-2"
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-ink" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4 text-ink stroke-[2.5]" />
                    <span>Sign In</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </main>

      {/* 4. Sovereign Footer */}
      <footer className="relative z-10 w-full px-6 sm:px-12 py-3 border-t border-gold/15 backdrop-blur-md bg-black/40 text-[10.5px] font-mono text-[#A8A29A] flex flex-col sm:flex-row items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Building2 className="w-3.5 h-3.5 text-gold" />
          <span>EUS Interior Studio • Tathawade, Pune - 411033</span>
        </div>
        <div className="flex items-center gap-2">
          <Phone className="w-3 h-3 text-gold" />
          <span>Support: +91 84211 19083</span>
        </div>
      </footer>
    </div>
  );
}
