import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import React, { useState } from 'react';
import { X, Send, AlertCircle, Compass, Mountain } from 'lucide-react';
const PRESET_QUERIES = [
    'I have six days in October.',
    'I’ve already seen Manali. Where next?',
    'Take me somewhere quiet with no crowds.',
    'Travelling with my elderly parents.',
    'I want snow but not commercial resorts.',
    'I just want to drive on empty mountain roads.',
];
export const AskPahadiModal = ({ isOpen, onClose, onSelectRoute, }) => {
    const [messages, setMessages] = useState([
        {
            id: 'welcome',
            sender: 'pahadi',
            text: 'Namaste. Main Pahadi hoon. I don’t recommend tourist spots; I know where the mountains still breathe quietly. Tell me your dates, who is travelling, or what you wish to leave behind.',
        },
    ]);
    const [inputText, setInputText] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    if (!isOpen)
        return null;
    const handleSend = (queryText) => {
        if (!queryText.trim())
            return;
        const userMsg = {
            id: Date.now().toString(),
            sender: 'user',
            text: queryText,
        };
        setMessages((prev) => [...prev, userMsg]);
        setInputText('');
        setIsTyping(true);
        setTimeout(() => {
            let reply = '';
            let targetRoute = undefined;
            const lower = queryText.toLowerCase();
            if (lower.includes('six days') || lower.includes('6 days') || lower.includes('october')) {
                reply = 'October in Upper Shimla is golden. The apple orchards around Kotgarh and Thanedar are harvest-ripe, and the central Himalayan snowline from Hatu Peak is crystal sharp. Skip the Shimla mall road and spend three nights in a cedar orchard homestay.';
                targetRoute = 'upper-shimla';
            }
            else if (lower.includes('already seen manali') || lower.includes('quiet') || lower.includes('crowd')) {
                reply = 'If Manali left you tired, don’t enter the town at all. Branch into Tirthan Valley first. The river has wild trout, wood-and-slate chalets, and zero horn-blowing. From there, cross through the Atal Tunnel to Sissu for massive glacial waterfalls.';
                targetRoute = 'kullu-manali';
            }
            else if (lower.includes('parent') || lower.includes('elderly') || lower.includes('family')) {
                reply = 'For parents, avoid sudden extreme altitude like Spiti. Choose Upper Shimla (Mashobra and Kotgarh). The roads are gentler, elevation stays under 2,400 meters, healthcare access is nearby, and forest walks are flat and deeply peaceful.';
                targetRoute = 'upper-shimla';
            }
            else if (lower.includes('snow') || lower.includes('drive') || lower.includes('empty')) {
                reply = 'Take The Great Himachal Loop. Over 1,200 km across Kinnaur and Spiti into Lahaul. The roads through Spiti canyon feel like driving on another planet. Keep 14 days minimum so your body acclimatizes gracefully.';
                targetRoute = 'great-himachal-loop';
            }
            else {
                reply = 'Mountain roads shouldn’t be rushed. Based on your thoughts, our slow travel belt through the valleys will give you space to breathe. Let’s look at Route 01 or 02.';
                targetRoute = 'upper-shimla';
            }
            const pahadiReply = {
                id: (Date.now() + 1).toString(),
                sender: 'pahadi',
                text: reply,
                recommendedRoute: targetRoute,
                disclaimer: 'Note: Real-time high-pass accessibility (Kunzum, Chanshal) and legal Green Tribunal permits require verification prior to departure.',
            };
            setMessages((prev) => [...prev, pahadiReply]);
            setIsTyping(false);
        }, 700);
    };
    return (_jsx("div", { className: "fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4", children: _jsxs("div", { className: "bg-[#121B16] border border-white/10 rounded-2xl w-full max-w-2xl h-[600px] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200", children: [_jsxs("div", { className: "p-4 sm:p-5 border-b border-white/10 flex items-center justify-between bg-[#16221C]", children: [_jsxs("div", { className: "flex items-center gap-3", children: [_jsx("div", { className: "w-10 h-10 rounded-full bg-[#24362C] border border-[#A3B899]/30 flex items-center justify-center text-white", children: _jsx(Mountain, { className: "w-5 h-5 text-[#A3B899]" }) }), _jsxs("div", { children: [_jsxs("div", { className: "flex items-center gap-2", children: [_jsx("h3", { className: "text-base font-serif text-[#FAF8F2]", children: "Ask Pahadi" }), _jsx("span", { className: "text-[10px] text-[#A3B899] font-mono uppercase bg-[#24362C] px-2 py-0.5 rounded", children: "Mountain Insider" })] }), _jsx("p", { className: "text-[11px] text-[#8E9A92]", children: "Curated travel guidance grounded in mountain geography" })] })] }), _jsx("button", { onClick: onClose, className: "p-2 text-[#8E9A92] hover:text-white rounded-lg transition-colors", children: _jsx(X, { className: "w-5 h-5" }) })] }), _jsxs("div", { className: "flex-1 overflow-y-auto p-4 sm:p-6 space-y-4", children: [messages.map((m) => (_jsxs("div", { className: `flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`, children: [_jsxs("div", { className: `max-w-[85%] rounded-2xl p-4 text-xs sm:text-sm leading-relaxed ${m.sender === 'user'
                                        ? 'bg-[#FAF8F2] text-[#111A15] font-medium'
                                        : 'bg-[#18261F] text-[#FAF8F2] border border-white/5'}`, children: [m.text, m.recommendedRoute && (_jsxs("div", { className: "mt-3 pt-3 border-t border-white/10 flex items-center justify-between gap-3", children: [_jsx("span", { className: "text-[11px] text-[#A3B899] font-mono", children: "Suggested Journey Match" }), _jsx("button", { onClick: () => {
                                                        onClose();
                                                        onSelectRoute(m.recommendedRoute);
                                                    }, className: "px-3 py-1 bg-[#FAF8F2] text-[#111A15] text-xs font-semibold rounded-md hover:bg-[#E8DFC5] transition-colors", children: "View Suggested Belt \u2192" })] }))] }), m.disclaimer && (_jsxs("div", { className: "flex items-center gap-1.5 text-[10px] text-[#8E9A92] mt-1.5 max-w-[85%] px-1 font-mono", children: [_jsx(AlertCircle, { className: "w-3 h-3 text-amber-400 shrink-0" }), _jsx("span", { children: m.disclaimer })] }))] }, m.id))), isTyping && (_jsxs("div", { className: "flex items-center gap-2 text-xs text-[#8E9A92] italic font-serif", children: [_jsx(Compass, { className: "w-3.5 h-3.5 animate-spin" }), _jsx("span", { children: "Pahadi is reflecting on the road..." })] }))] }), _jsx("div", { className: "p-3 bg-[#0E1612] border-t border-white/5 overflow-x-auto flex gap-2 no-scrollbar", children: PRESET_QUERIES.map((preset) => (_jsx("button", { onClick: () => handleSend(preset), className: "text-[11px] px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 text-[#D5CEBF] whitespace-nowrap shrink-0 border border-white/5 transition-colors", children: preset }, preset))) }), _jsxs("form", { onSubmit: (e) => {
                        e.preventDefault();
                        handleSend(inputText);
                    }, className: "p-4 bg-[#141F19] border-t border-white/10 flex items-center gap-2", children: [_jsx("input", { type: "text", value: inputText, onChange: (e) => setInputText(e.target.value), placeholder: "Ask Pahadi about roads, seasons, or quiet valleys...", className: "flex-1 bg-[#0A110D] border border-white/10 rounded-full px-4 py-2.5 text-xs text-white placeholder-[#5E6962] focus:outline-none focus:border-[#A3B899]" }), _jsx("button", { type: "submit", className: "p-2.5 rounded-full bg-[#FAF8F2] text-[#111A15] hover:bg-[#E8DFC5] transition-colors shrink-0", children: _jsx(Send, { className: "w-4 h-4" }) })] })] }) }));
};
