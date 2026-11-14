import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import React from 'react';
import { HIGH_PASSES } from '../data/enrouteData';
import { ShieldAlert, CheckCircle2, Clock, CloudSnow, Info } from 'lucide-react';
export const SeasonalIntelligence = () => {
    const getBadge = (status) => {
        switch (status) {
            case 'OPEN':
                return (_jsxs("span", { className: "flex items-center gap-1.5 text-xs text-emerald-400 font-mono", children: [_jsx(CheckCircle2, { className: "w-3.5 h-3.5" }), _jsx("span", { children: "OPEN & VERIFIED" })] }));
            case 'SEASONAL':
                return (_jsxs("span", { className: "flex items-center gap-1.5 text-xs text-amber-300 font-mono", children: [_jsx(Clock, { className: "w-3.5 h-3.5" }), _jsx("span", { children: "SEASONAL ACCESS ONLY" })] }));
            case 'WINTER_ROUTE':
                return (_jsxs("span", { className: "flex items-center gap-1.5 text-xs text-cyan-300 font-mono", children: [_jsx(CloudSnow, { className: "w-3.5 h-3.5" }), _jsx("span", { children: "WINTER DETOUR APPLIED" })] }));
            case 'CHECKING_ROAD':
                return (_jsxs("span", { className: "flex items-center gap-1.5 text-xs text-orange-400 font-mono", children: [_jsx(ShieldAlert, { className: "w-3.5 h-3.5" }), _jsx("span", { children: "CONFIRMATION REQUIRED" })] }));
        }
    };
    return (_jsxs("div", { className: "w-full rounded-2xl bg-[#0F1713] border border-white/10 p-6 sm:p-8 space-y-6", children: [_jsxs("div", { className: "flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-4", children: [_jsxs("div", { children: [_jsxs("div", { className: "flex items-center gap-2 text-xs uppercase tracking-widest text-[#A3B899]", children: [_jsx(CloudSnow, { className: "w-3.5 h-3.5" }), _jsx("span", { children: "Real Mountain Safety & Topography" })] }), _jsx("h2", { className: "text-2xl font-serif text-[#FAF8F2] mt-0.5", children: "Seasonal High Pass Intelligence" }), _jsx("p", { className: "text-xs text-[#8E9A92] mt-0.5", children: "Himalayan passes are governed by snow, not calendars. We monitor access daily." })] }), _jsxs("div", { className: "flex items-center gap-2 text-[11px] text-[#D5CEBF] bg-white/5 px-3 py-1.5 rounded-lg border border-white/5", children: [_jsx(Info, { className: "w-3.5 h-3.5 text-[#A3B899] shrink-0" }), _jsx("span", { children: "Dynamic CMS Statuses \u00B7 Never Assumes Year-Round Transit" })] })] }), _jsx("div", { className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4", children: HIGH_PASSES.map((pass) => (_jsxs("div", { className: "p-4 rounded-xl bg-[#141E18] border border-white/5 space-y-3 hover:border-white/15 transition-all", children: [_jsxs("div", { className: "flex items-start justify-between gap-2", children: [_jsxs("div", { children: [_jsx("h3", { className: "text-base font-serif text-[#FAF8F2]", children: pass.name }), _jsx("div", { className: "text-[11px] text-[#8E9A92] font-mono", children: pass.altitude })] }), _jsx("div", { className: "shrink-0", children: getBadge(pass.status) })] }), _jsxs("div", { className: "text-xs text-[#A3B899] font-mono", children: ["Operational Window: ", pass.seasonWindow] }), _jsx("p", { className: "text-xs text-[#D5CEBF] leading-relaxed", children: pass.operationalNote }), _jsxs("div", { className: "text-[10px] text-[#5E6962] font-mono pt-1 border-t border-white/5", children: ["Source: ", pass.lastUpdated] })] }, pass.name))) })] }));
};
