
import React, { useState } from "react";
import {
  ChevronDown,
  Menu,
  X,
  ArrowUpRight,
  UserRound,
  LogOut,
} from "lucide-react";

export const Navigation = ({
  currentPage,
  onNavigate,
  onOpenPlanner,
  user,
  onOpenAuth,
  onLogout,
}) => {
  const [routesMenuOpen, setRoutesMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleRouteSelect = (routeId) => {
    setRoutesMenuOpen(false);
    setMobileMenuOpen(false);

    if (routeId === "upper-shimla")
      onNavigate("route-upper-shimla");

    if (routeId === "kullu-manali")
      onNavigate("route-kullu-manali");

    if (routeId === "great-himachal-loop")
      onNavigate("route-great-himachal-loop");
  };

  const handleLogout = async () => {
    try {
      await onLogout();
      setMobileMenuOpen(false);
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-40 bg-[#111A15]/85 backdrop-blur-md border-b border-white/5 transition-all">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between gap-8">

          {/* Logo */}
          <button
            onClick={() => {
              onNavigate("home");
              setMobileMenuOpen(false);
            }}
            className="text-xl sm:text-2xl font-serif font-normal tracking-[0.2em] text-[#FAF8F2] hover:text-[#E8DFC5] transition-colors whitespace-nowrap shrink-0"
          >
            ENROUTE
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-8 text-xs uppercase tracking-widest text-[#FAF8F2]/75">

            {/* Routes dropdown */}
            <div className="relative">
              <button
                onClick={() => setRoutesMenuOpen(!routesMenuOpen)}
                onMouseEnter={() => setRoutesMenuOpen(true)}
                className={`flex items-center gap-1.5 hover:text-white transition-colors py-2 ${
                  currentPage.startsWith("route")
                    ? "text-white font-medium"
                    : ""
                }`}
              >
                Routes
                <ChevronDown className="w-3 h-3 text-[#A3B899]" />
              </button>

              {routesMenuOpen && (
                <div
                  onMouseLeave={() => setRoutesMenuOpen(false)}
                  className="absolute top-full left-0 w-72 bg-[#16221C] border border-white/10 rounded-xl p-3 shadow-2xl space-y-1.5 backdrop-blur-xl"
                >
                  <button
                    onClick={() => handleRouteSelect("upper-shimla")}
                    className="w-full text-left p-2.5 rounded-lg hover:bg-white/5 group"
                  >
                    <span className="text-xs font-semibold text-[#FAF8F2]">
                      Route 01
                    </span>
                    <p className="text-xs text-[#D5CEBF] font-serif">
                      The Upper Shimla Route
                    </p>
                    <p className="text-[11px] text-[#8E9A92]">
                      Apple country, quiet forests, Chanshal
                    </p>
                  </button>

                  <button
                    onClick={() => handleRouteSelect("kullu-manali")}
                    className="w-full text-left p-2.5 rounded-lg hover:bg-white/5 group"
                  >
                    <span className="text-xs font-semibold text-[#FAF8F2]">
                      Route 02
                    </span>
                    <p className="text-xs text-[#D5CEBF] font-serif">
                      The Kullu-Manali Route
                    </p>
                    <p className="text-[11px] text-[#8E9A92]">
                      Tirthan river, Naggar, Atal Tunnel, Sissu
                    </p>
                  </button>

                  <button
                    onClick={() => handleRouteSelect("great-himachal-loop")}
                    className="w-full text-left p-2.5 rounded-lg hover:bg-white/5 group"
                  >
                    <span className="text-xs font-semibold text-[#FAF8F2]">
                      Route 03
                    </span>
                    <p className="text-xs text-[#D5CEBF] font-serif">
                      The Great Himachal Loop
                    </p>
                    <p className="text-[11px] text-[#8E9A92]">
                      Kinnaur, Spiti desert, Kunzum pass
                    </p>
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={() => onNavigate("experiences")}
              className="hover:text-white whitespace-nowrap"
            >
              Experiences
            </button>

            <button
              onClick={() => onNavigate("secrets")}
              className="hover:text-white whitespace-nowrap"
            >
              Secrets
            </button>

            <button
              onClick={() => onNavigate("stories")}
              className="hover:text-white whitespace-nowrap"
            >
              Pahadi Stories
            </button>

            <button
              onClick={() => onNavigate("films")}
              className="hover:text-white whitespace-nowrap"
            >
              Films
            </button>

            <button
              onClick={() => onNavigate("about")}
              className="hover:text-white whitespace-nowrap"
            >
              Philosophy
            </button>
          </nav>

          {/* Right side buttons */}
          <div className="flex items-center gap-3 shrink-0">

            {/* Login / User */}
            {user ? (
              <div className="hidden sm:flex items-center gap-2">
                <span className="text-xs text-[#E8DFC5] max-w-24 truncate">
                  {user.name}
                </span>

                <button
                  onClick={handleLogout}
                  title="Logout"
                  className="p-2.5 text-[#FAF8F2] border border-white/15 rounded-full hover:bg-white/10 transition-colors"
                >
                  <LogOut size={16} />
                </button>
              </div>
            ) : (
              <button
                onClick={onOpenAuth}
                className="px-4 py-2.5 text-xs font-semibold uppercase tracking-widest text-[#FAF8F2] border border-white/20 rounded-full hover:bg-white/10 transition-all flex items-center gap-2"
              >
                <UserRound size={14} />
                Login
              </button>
            )}

            {/* Planner */}
            <button
              onClick={onOpenPlanner}
              className="px-5 py-2.5 text-xs font-semibold uppercase tracking-widest text-[#111A15] bg-[#FAF8F2] rounded-full hover:bg-[#E8DFC5] transition-all transform hover:scale-[1.02] shadow-sm whitespace-nowrap flex items-center gap-1.5"
            >
              <span>Take The Road</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>

            {/* Mobile menu button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 text-[#FAF8F2]"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? (
                <X className="w-6 h-6" />
              ) : (
                <Menu className="w-6 h-6" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-30 bg-[#0F1713]/98 pt-24 px-6 flex flex-col justify-between pb-8 lg:hidden">

          <div className="space-y-6">
            <div className="text-xs uppercase tracking-widest text-[#8E9A92] pb-2 border-b border-white/10">
              Navigation
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <div className="text-xs uppercase tracking-wider text-[#A3B899]">
                  Three Travel Belts
                </div>

                <button
                  onClick={() => handleRouteSelect("upper-shimla")}
                  className="block text-lg font-serif text-[#FAF8F2] py-1"
                >
                  Route 01 · Upper Shimla
                </button>

                <button
                  onClick={() => handleRouteSelect("kullu-manali")}
                  className="block text-lg font-serif text-[#FAF8F2] py-1"
                >
                  Route 02 · Kullu-Manali & Beyond
                </button>

                <button
                  onClick={() => handleRouteSelect("great-himachal-loop")}
                  className="block text-lg font-serif text-[#FAF8F2] py-1"
                >
                  Route 03 · The Great Himachal Loop
                </button>
              </div>

              <div className="pt-4 border-t border-white/5 space-y-3">
                {[
                  ["experiences", "Stay & Food Experiences"],
                  ["secrets", "Enroute Secrets"],
                  ["stories", "Pahadi The Wanderer"],
                  ["films", "Enroute Films & Reels"],
                  ["about", "Our Philosophy"],
                  ["responsible-travel", "Responsible Travel"],
                ].map(([page, label]) => (
                  <button
                    key={page}
                    onClick={() => {
                      onNavigate(page);
                      setMobileMenuOpen(false);
                    }}
                    className="block text-base text-[#D5CEBF] text-left w-full"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-white/10 space-y-4">

            {user ? (
              <div className="space-y-3">
                <p className="text-sm text-[#E8DFC5]">
                  Welcome, {user.name}
                </p>

                <button
                  onClick={handleLogout}
                  className="w-full py-3 border border-white/20 text-[#FAF8F2] text-xs uppercase tracking-widest rounded-full"
                >
                  Logout
                </button>
              </div>
            ) : (
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth();
                }}
                className="w-full py-3 border border-white/20 text-[#FAF8F2] text-xs uppercase tracking-widest rounded-full"
              >
                Login / Register
              </button>
            )}

            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenPlanner();
              }}
              className="w-full py-3 text-center bg-[#FAF8F2] text-[#111A15] text-xs uppercase tracking-widest font-semibold rounded-full"
            >
              Plan Your Journey
            </button>

            <p className="text-[11px] text-center text-[#8E9A92] italic">
              “Mountains have curved roads, but straight people.”
            </p>
          </div>
        </div>
      )}
    </>
  );
};

export default Navigation;
