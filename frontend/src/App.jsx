// app
/* eslint-disable no-unused-vars */

import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Send, User, Bot, Loader, Zap, Aperture, MessageSquare, Mic, Image as ImageIcon, Trash2 } from 'lucide-react';
// --- REMOVED: All Firebase imports ---

// --- Configuration and Constants ---

// --- ✅ NEW: Automatic Backend URL Switching ---
// This checks if you are in development (npm run dev) or production (build)
const isDevelopment = import.meta.env.MODE === 'development';
const BACKEND_URL = isDevelopment 
    ? "http://localhost:3001"                // Use this for local testing
    : "https://taskeen-ai.onrender.com";     // Use this for deployed (Vercel)

console.log(`App is running in ${import.meta.env.MODE} mode, backend is ${BACKEND_URL}`);
// --- End of New Code ---


const STYLE_PRESETS = [
    { name: "Cinematic", prompt: ", highly detailed, dramatic lighting, 8k, photorealistic" },
    { name: "Vaporwave", prompt: ", bright neon colors, retro 80s aesthetic, synthwave" },
    { name: "Pixel Art", prompt: ", 8-bit, low resolution, charming, vintage game style" },
    { name: "Oil Painting", prompt: ", thick impasto brushstrokes, canvas texture, classic renaissance style" },
];

// --- Utility Functions ---
const fetchWithRetry = async (url, options, retries = 3) => {
    for (let i = 0; i < retries; i++) {
        try {
            const response = await fetch(url, options);
            const contentType = response.headers.get('content-type');
            if (!response.ok) {
                if (contentType && contentType.includes('application/json')) {
                    const errorData = await response.json();
                    throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
                } else {
                     const errorText = await response.text();
                     throw new Error(`HTTP error! status: ${response.status}. Response: ${errorText}`);
                }
            }
            if (contentType && contentType.startsWith('image')) {
                 return response;
            }
            return response;
        } catch (error) {
            if (i === retries - 1) {
                console.error("Fetch failed after all retries:", error);
                throw error;
            }
            const delay = Math.pow(2, i) * 1000;
             console.log(`Retrying fetch in ${delay / 1000}s...`);
            await new Promise(resolve => setTimeout(resolve, delay));
        }
    }
    throw new Error("Fetch failed after multiple retries.");
};


// --- Reusable Components ---
const Spinner = () => (
    <motion.div
        className="flex-center p-4"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
    >
        <Loader className="icon-size text-indigo-400 animate-spin" />
    </motion.div>
);

const Card = ({ children, className = "", hover = true }) => (
    <motion.div
        className={`card ${className}`}
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -15 }}
        transition={{ duration: 0.3 }}
        whileHover={hover ? { scale: 1.01, boxShadow: "0 0 25px rgba(216, 180, 254, 0.4)" } : {}}
    >
        {children}
    </motion.div>
);

const NavButton = ({ icon: Icon, label, isActive, onClick }) => (
    <motion.button
        className={`nav-button ${isActive ? 'nav-button-active' : 'nav-button-inactive'}`}
        onClick={onClick}
        whileTap={{ scale: 0.95 }}
        aria-label={label}
    >
        <Icon className="icon-size" />
        <span className="nav-label">{label}</span>
    </motion.button>
);

const Footer = () => (
    <footer className="app-footer">
        <div className="footer-content">
            <p className="text-sm text-gray-400 mb-2">
                © 2025 Taskeen AI Studio.
            </p>
            <p className="footer-name">
                TASKEEN HYDRI
            </p>
        </div>
    </footer>
);

// --- Section 1: Avatar Studio ---
const AvatarStudio = ({ avatarVideoUrl, setAvatarVideoUrl }) => {
    
    // --- ⚠️ This is a valid public Avatar ID ---
    const [avatarId, setAvatarId] = useState("Annie_Lounge_Standing_Front_public");
    // --- End of ATTENTION ---

    const [speechText, setSpeechText] = useState("Hello, I'm Taskeen's AI assistant!");
    const [isGenerating, setIsGenerating] = useState(false);
    const [pollingVideoId, setPollingVideoId] = useState(null);
    const [statusMessage, setStatusMessage] = useState('Enter text and click "Speak" to generate a video.');

    const checkVideoStatus = useCallback(async (videoId) => {
        try {
            const response = await fetch(`${BACKEND_URL}/api/avatar-video-status?id=${videoId}`);
            if (!response.ok) {
                 let errorMsg;
                 try {
                     const errorData = await response.json();
                     errorMsg = errorData.error || `Status check failed: ${response.status}`;
                 } catch (e) {
                     errorMsg = await response.text();
                 }
                 throw new Error(errorMsg);
            }
            const result = await response.json();

            if (!result || !result.data || typeof result.data.status === 'undefined') {
                console.error("Invalid status response structure:", result);
                throw new Error("Received invalid status response from backend.");
            }

            if (result.data.status === 'done' || result.data.status === 'completed') {
                setAvatarVideoUrl(result.data.video_url);
                setPollingVideoId(null);
                setIsGenerating(false);
                setStatusMessage('Video is ready!');
            } else if (result.data.status === 'error' || result.data.status === 'failed') {
                setPollingVideoId(null);
                setIsGenerating(false);
                const errorMessage = result.data.error?.message || 'Unknown error';
                setStatusMessage(`Video generation failed. Error: ${errorMessage}`);
            } else {
                setStatusMessage(`Processing video... (Status: ${result.data.status})`);
            }
        } catch (error) {
            console.error("Error polling video status:", error);
            setStatusMessage(`Error checking video status: ${error.message}`);
            setIsGenerating(false);
            setPollingVideoId(null);
        }
    }, [setAvatarVideoUrl]); 

    useEffect(() => {
        if (!pollingVideoId) return;
        const intervalId = setInterval(() => {
            checkVideoStatus(pollingVideoId);
        }, 5000);
        return () => clearInterval(intervalId);
    }, [pollingVideoId, checkVideoStatus]);

    const handleAvatarSpeak = useCallback(async (e) => {
        e.preventDefault();
         
        if (isGenerating || !speechText.trim() || !avatarId) {
            if (!speechText.trim()) {
                 setStatusMessage("Please enter some text for the avatar to speak.");
            }
            return;
        }
        setIsGenerating(true);
        setAvatarVideoUrl('');
        setStatusMessage('Submitting video job to backend...');
        try {
            const response = await fetch(`${BACKEND_URL}/api/start-avatar-video`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    text: speechText.trim(),
                    avatar_id: avatarId 
                })
            });
             
             if (!response.ok) {
                let errorMsg;
                try {
                    const errorData = await response.json();
                    errorMsg = errorData.error || JSON.stringify(errorData);
                } catch (jsonError) {
                    errorMsg = `Server responded with ${response.status} ${response.statusText}`;
                }
                throw new Error(`Backend error (${response.status}): ${errorMsg}`);
             }

            const data = await response.json();
            if (data.error) throw new Error(data.error);
            if (!data.video_id) throw new Error("Backend did not return a video_id.");
            setStatusMessage('Job started, waiting for processing...');
            setPollingVideoId(data.video_id);
        } catch (error) {
            console.error("Avatar speech error:", error);
            setIsGenerating(false);
            setStatusMessage(`Error starting job: ${error.message}`);
        }
    }, [speechText, isGenerating, avatarId, setAvatarVideoUrl]);

    return (
        <div className="max-w-4xl mx-auto flex flex-col h-full overflow-y-auto custom-scrollbar">
            <div className="p-desktop space-y-8">
                <h2 className="text-3xl sm-text-4xl font-extrabold text-white text-center">T-AI Studio</h2>
                <Card className="card-desktop-pad">
                     <h3 className="text-xl font-semibold text-indigo-300 mb-4">
                        Generated Avatar
                    </h3>
                    <div className="relative aspect-video bg-gray-900-50 rounded-lg overflow-hidden mb-4 shadow-2xl flex-center">
                        {(isGenerating || pollingVideoId || !avatarVideoUrl) ? (
                            <div className="absolute inset-0 flex-center flex-col p-4 text-center">
                                { (isGenerating || pollingVideoId) && <Spinner /> }
                                <p className="mt-2 text-indigo-300">
                                    {statusMessage}
                                </p>
                            </div>
                        ) : (
                            <video
                                src={avatarVideoUrl}
                                key={avatarVideoUrl}
                                autoPlay loop controls muted playsInline
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                     console.error("Video element error:", e);
                                     setStatusMessage("Error loading video. Please try generating again.");
                                     setAvatarVideoUrl('');
                                }}
                            >
                                Your browser does not support the video tag.
                            </video>
                        )}
                    </div>
                </Card>
                <Card className="card-desktop-pad">
                     <form onSubmit={handleAvatarSpeak} className="space-y-4">
                        <label htmlFor="speech-text" className="text-lg font-semibold text-indigo-200 block">
                           🎙️Enter text for the avatar to speak
                        </label>
                        <div className="form-layout">
                            <input
                                id="speech-text"
                                type="text"
                                value={speechText}
                                onChange={(e) => setSpeechText(e.target.value)}
                                placeholder="Enter text for the avatar to speak"
                                className="input-text placeholder-text"
                                required
                            />
                            <motion.button
                                type="submit"
                                className="btn-green btn-base"
                                whileHover={{ scale: 1.03, boxShadow: "0 0 20px rgba(34, 197, 94, 0.6)" }}
                                whileTap={{ scale: 0.98 }}
                                disabled={isGenerating || pollingVideoId}
                            >
                                <Mic className="icon-size mr-2 nav-label" />
                                { (isGenerating || pollingVideoId) ? 'Processing...' : 'Speak'}
                            </motion.button>
                        </div>
                    </form>
                </Card>
                <Card className="text-sm text-yellow-400" hover={false}>
                     <p>
                        ⚠️ **LIVE API NOTE:** Generation is asynchronous and may take several minutes.
                    </p>
                </Card>
            </div>
        </div>
    );
};


// --- Section 2: Chatbot ---
const Chatbot = () => {
    const [chatHistory, setChatHistory] = useState([
        { role: 'ai', text: "Hello! I'm the Taskeen AI Studio Chatbot. How can I assist you today? ." }
    ]);
    const [inputMessage, setInputMessage] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);

    const chatContainerRef = React.useRef(null);

    useEffect(() => {
        if (chatContainerRef.current) {
            chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
        }
    }, [chatHistory, isLoading]);

    const handleChatSubmit = useCallback(async (e) => {
        e.preventDefault();
        if (!inputMessage.trim() || isLoading) return;

        const userMessage = inputMessage.trim();
        const newHistory = [...chatHistory, { role: 'user', text: userMessage }];
        setChatHistory(newHistory);
        setInputMessage('');
        setIsLoading(true);
        setError(null);

        const prompt = userMessage;
        const systemPrompt = "You are a helpful and creative AI assistant for an Taskeen AI Studio. Provide concise, friendly responses. Use Google Search grounding when discussing real-time events or facts. Format your output using markdown.";

        const payload = {
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            tools: [{ "google_search": {} }],
            systemInstruction: { parts: [{ text: systemPrompt }] },
        };

        try {
            const response = await fetchWithRetry(`${BACKEND_URL}/api/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

             const result = await response.json();

            if(result.error) {
                 if (result.error.toLowerCase().includes('api key configured on the server') || result.error.toLowerCase().includes('permission denied') || result.error.toLowerCase().includes('invalid google api key')) {
                     throw new Error("Chat API Error: The GOOGLE_API_KEY on the backend might be invalid or missing. Please check the backend .env file.");
                 }
                 throw new Error(result.error);
            }

            const text = result.candidates?.[0]?.content?.parts?.[0]?.text;
            if (!text) {
                console.error("Invalid response structure from Gemini:", result);
                if (!result.candidates || result.candidates.length === 0) {
                     throw new Error("Sorry, I received no response candidates from the AI.");
                } else if (!result.candidates[0].content?.parts?.[0]?.text) {
                    const finishReason = result.candidates[0].finishReason;
                    const safetyRatings = result.candidates[0].safetyRatings;
                    if (finishReason && finishReason !== 'STOP' && finishReason !== 'MAX_TOKENS') {
                         let reasonDetail = finishReason;
                         if (safetyRatings?.length > 0) {
                              reasonDetail += ` (${safetyRatings.map(r => `${r.category}: ${r.probability}`).join(', ')})`;
                         }
                         throw new Error(`Sorry, the response was stopped or blocked. Reason: ${reasonDetail}`);
                    } else if (!result.candidates[0].content) {
                         throw new Error("Sorry, the AI response structure was missing expected content.");
                    }
                    else {
                         throw new Error("Sorry, I received an empty response part from the AI.");
                    }
                } else {
                     throw new Error("Sorry, I couldn't process that request due to an unexpected response format.");
                }
            }
            setChatHistory(prev => [...prev, { role: 'ai', text }]);
        } catch (error) {
            console.error("Chat API error in handleChatSubmit:", error);
            const errorText = error.message || "Apologies, an unknown error occurred during the chat request.";
            setError(errorText);
            setChatHistory(prev => [...prev, { role: 'ai', text: `Error: ${errorText}` }]);
        } finally {
            setIsLoading(false);
        }
    }, [inputMessage, isLoading, chatHistory]);

    return (
         <div className="max-w-3xl mx-auto flex flex-col h-full">
              <h2 className="text-3xl sm-text-4xl font-extrabold text-white text-center mb-4 nav-label flex-shrink-0">Taskeen Chatbot</h2>
              <br /><br />
              <Card className="flex-grow overflow-hidden flex flex-col p-0 rounded-xl min-h-0" hover={false}>
                <div className="chat-card-inner">
                    <div
                        ref={chatContainerRef}
                        className="flex-grow p-4 space-y-4 overflow-y-auto custom-scrollbar"
                        aria-live="polite"
                    >
                        <AnimatePresence initial={false}>
                            {chatHistory.map((message, index) => (
                                <motion.div
                                    key={index}
                                    layout
                                    className={message.role === 'user' ? 'msg-user' : 'msg-ai'}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0 }}
                                    transition={{ duration: 0.3, type: "spring", stiffness: 100 }}
                                >
                                    <div className={`${message.role === 'user' ? 'bubble-user' : 'bubble-ai'} bubble-base`}>
                                        <div className="flex space-x-2">
                                            <div className="flex-shrink-0 pt-half">
                                                {message.role === 'user' ?
                                                 <User className="icon-size text-white" aria-label="User message"/> :
                                                 <Bot className="icon-size text-indigo-300" aria-label="AI message"/>
                                                }
                                            </div>
                                            <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.text}</p>
                                        </div>
                                    </div>
                                </motion.div>
                            ))}
                        </AnimatePresence>
                        {isLoading && (
                            <div className="msg-ai">
                                <motion.div
                                    layout
                                    className="bubble-ai bubble-base"
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                >
                                    <Spinner />
                                </motion.div>
                            </div>
                        )}
                    </div>
                    <form onSubmit={handleChatSubmit} className="p-4 border-t border-white-10 bg-gray-900-50 flex-shrink-0">
                        <div className="chat-input-container">
                            <input
                                type="text"
                                value={inputMessage}
                                onChange={(e) => setInputMessage(e.target.value)}
                                placeholder="Ask the AI anything..."
                                className="input-text input-chat flex-grow placeholder-text"
                                disabled={isLoading}
                                aria-label="Chat input"
                            />
                            <motion.button
                                type="submit"
                                className="btn-indigo btn-base btn-compact-mobile"
                                whileHover={{ scale: 1.05, boxShadow: "0 0 15px rgba(99, 102, 241, 0.8)" }}
                                whileTap={{ scale: 0.95 }}
                                disabled={isLoading || !inputMessage.trim()}
                                aria-label="Send chat message"
                            >
                                <Send className="icon-size" />
                                <span className="nav-label">Send</span>
                            </motion.button>
                        </div>
                    </form>
                </div>
            </Card>
        </div>
    );
};


// --- Section 3: Image Studio (Refine Button Added) ---
const ImageStudio = () => {
    const [imagePrompt, setImagePrompt] = useState('');
    const [lastGeneratedImage, setLastGeneratedImage] = useState(null);
    const [currentPromptForDisplay, setCurrentPromptForDisplay] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isRefining, setIsRefining] = useState(false); 
    const [error, setError] = useState(null);

    const handleRefinePrompt = useCallback(async (e) => {
        e.preventDefault();
        const currentPrompt = imagePrompt.trim();
        if (!currentPrompt || isLoading || isRefining) return;

        setIsRefining(true);
        setError(null);
        
        const systemPrompt = "You are an AI assistant that refines user prompts for a text-to-image generator. Take the user's prompt and make it more detailed, vivid, and descriptive, focusing on visual elements. Do not add any conversational text or chitchat. Only return the refined prompt and nothing else. For example, if the user provides 'a cat', you might return 'A majestic, fluffy white Persian cat with piercing blue eyes, lounging on a luxurious red velvet cushion in a sunlit Victorian room.'";

        const payload = {
            contents: [{ role: "user", parts: [{ text: currentPrompt }] }],
            systemInstruction: { parts: [{ text: systemPrompt }] },
        };

        try {
            const response = await fetchWithRetry(`${BACKEND_URL}/api/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const result = await response.json();
            if (result.error) throw new Error(result.error);
            
            const refinedText = result.candidates?.[0]?.content?.parts?.[0]?.text;
            if (!refinedText) {
                throw new Error("Sorry, the AI could not refine the prompt.");
            }
            
            setImagePrompt(refinedText.trim());

        } catch (error) {
            console.error("Prompt refining error:", error);
            setError(`Failed to refine prompt: ${error.message}`);
        } finally {
            setIsRefining(false);
        }
    }, [imagePrompt, isLoading, isRefining]);

    const handleImageGeneration = useCallback(async (e) => {
        e.preventDefault();
        const currentPrompt = imagePrompt.trim();
        if (!currentPrompt || isLoading || isRefining) return; 
        setIsLoading(true);
        setError(null);
        setLastGeneratedImage(null);
        setCurrentPromptForDisplay(currentPrompt);
         console.log("Image Generation: Starting for prompt:", currentPrompt);
        try {
            const response = await fetchWithRetry(`${BACKEND_URL}/api/generate-image`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ prompt: currentPrompt })
            });
             console.log("Image Generation: Received response from backend.");
             const contentType = response.headers.get('content-type');
            if (contentType && contentType.includes('image')) {
                 console.log("Image Generation: Received image blob.");
                const imageBlob = await response.blob();
                const imageUrl = URL.createObjectURL(imageBlob);
                setLastGeneratedImage(imageUrl);
                 console.log("Image Generation: Created object URL:", imageUrl);
                 setImagePrompt('');
            } else {
                 console.error("Image Generation: Received unexpected non-image response.", response);
                 let errorMsg;
                 try {
                     const errorData = await response.json();
                     errorMsg = errorData.error || `Received unexpected response from image generation`;
                 } catch (e) {
                     errorMsg = await response.text();
                 }
                 throw new Error(errorMsg);
            }
        } catch (error) {
            console.error("Image API call error:", error);
            let displayError = `Failed to generate image.`;
             if (error.message.includes("HF_TOKEN") || error.message.includes("Hugging Face Auth Error") || error.message.includes("Hugging Face API token")) {
                 displayError = "Image Generation Error: The Hugging Face token on the backend might be invalid or missing. Please check the backend .env file.";
             } else if (error.message.includes("HTTP error")) {
                  displayError += ` Server responded unexpectedly. Please check backend logs. (${error.message})`;
             } else {
                  displayError += ` ${error.message}`;
             }
            setError(displayError);
        } finally {
            console.log("Image Generation: Finished.");
            setIsLoading(false);
        }
    }, [imagePrompt, isLoading, isRefining]); 

     useEffect(() => {
         let currentUrl = lastGeneratedImage;
         return () => {
             if (currentUrl) {
                 console.log("Image Generation: Revoking object URL:", currentUrl);
                 URL.revokeObjectURL(currentUrl);
             }
         };
     }, [lastGeneratedImage]);

    const handleApplyPreset = useCallback((preset) => {
        if (isLoading || isRefining) return; 
        setImagePrompt(prev => (prev.trim() + (prev.trim() && preset.prompt.startsWith(',') ? '' : ' ') + preset.prompt).trim());
    }, [isLoading, isRefining]); 

    const PresetButton = ({ preset }) => (
        <motion.button
            type="button"
            onClick={() => handleApplyPreset(preset)}
            className="btn-preset transition"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            aria-label={`Apply ${preset.name} style`}
            disabled={isLoading || isRefining} 
        >
            {preset.name}
        </motion.button>
    );

    return (
        <div className="max-w-7xl mx-auto flex flex-col h-full overflow-y-auto custom-scrollbar">
            <div className="p-desktop space-y-8">
                <h2 className="text-3xl sm-text-4xl font-extrabold text-white text-center">AI Image Studio</h2>
                <Card className="card-desktop-pad" hover={false}>
                    <form onSubmit={handleImageGeneration} className="space-y-4">
                        <label htmlFor="image-prompt" className="text-lg font-semibold text-indigo-200 block">
                            Describe Your Image✨
                        </label>
                        <div className="form-layout mb-4">
                            <input
                                id="image-prompt"
                                type="text"
                                value={imagePrompt}
                                onChange={(e) => setImagePrompt(e.target.value)}
                                placeholder="e.g., A majestic dragon soaring over a glowing cyberpunk city..."
                                className="input-text placeholder-text"
                                required
                                aria-required="true"
                                disabled={isLoading || isRefining} 
                            />
                            
                            <motion.button
                                type="button"
                                onClick={handleRefinePrompt}
                                className="btn-indigo btn-base transition"
                                whileHover={{ scale: 1.03, boxShadow: "0 0 20px rgba(129, 140, 248, 0.6)" }}
                                whileTap={{ scale: 0.98 }}
                                disabled={isLoading || isRefining || !imagePrompt.trim()}
                                aria-label="Refine prompt"
                            >
                                <Zap className="icon-size mr-2 nav-label" />
                                {isRefining ? 'Refining...' : 'Refine'}
                            </motion.button>

                            <motion.button
                                type="submit"
                                className="btn-purple btn-base transition"
                                whileHover={{ scale: 1.03, boxShadow: "0 0 20px rgba(147, 51, 234, 0.6)" }}
                                whileTap={{ scale: 0.98 }}
                                disabled={isLoading || isRefining || !imagePrompt.trim()}
                                aria-disabled={isLoading || isRefining || !imagePrompt.trim()}
                            >
                                <ImageIcon className="icon-size mr-2 nav-label" />
                                {isLoading ? 'Generating...' : 'Generate Image'}
                            </motion.button>
                        </div>
                        <div className="space-y-2">
                            <p className="text-sm font-semibold text-indigo-300">Quick Styles:</p>
                            <div className="flex flex-wrap gap-2">
                                {STYLE_PRESETS.map((preset) => (
                                    <PresetButton key={preset.name} preset={preset} />
                                ))}
                            </div>
                        </div>
                        {(isLoading || isRefining) && <div className="mt-4"><Spinner /></div>}
                        {error && <p className="text-sm text-red-400 mt-4 text-center p-2 bg-red-900 bg-opacity-30 rounded">{error}</p>}
                    </form>
                </Card>
                <AnimatePresence>
                    {lastGeneratedImage && (
                        <Card className="card-desktop-pad" key="latest-image-card" hover={false}>
                            <h3 className="text-2xl font-extrabold text-indigo-300 mb-4">
                                Latest Generation
                            </h3>
                            <div className="relative aspect-square bg-gray-900-50 rounded-xl overflow-hidden mb-4 shadow-2xl">
                                <img
                                    src={lastGeneratedImage}
                                    alt={currentPromptForDisplay || "Latest generated image"}
                                    className="w-full h-full object-cover"
                                     onError={(e) => {
                                         console.error("Image element error:", e);
                                         setError("Error loading generated image preview.");
                                         setLastGeneratedImage(null);
                                     }}
                                />
                            </div>
                            <p className="text-sm text-indigo-200 break-words bg-black-50 p-4 rounded-lg">
                                Prompt: <span className="font-mono">{currentPromptForDisplay}</span>
                            </p>
                        </Card>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
};




// --- Main Application Component ---

const App = () => {
    // --- ✅ FIX: Set default tab to 'image' ---
    const [activeTab, setActiveTab] = useState('image');
    const [avatarVideoUrl, setAvatarVideoUrl] = useState('');
    
    // --- ✅ REMOVED: Firebase states and useEffect hook ---

    const APP_CSS = `
        .app-container { min-height: 100vh; font-family: 'Inter', sans-serif; color: #fff; overflow-x: hidden; background-color: #0d0d1a; display: flex; flex-direction: column; }
        .background-fixed { position: fixed; top: 0; right: 0; bottom: 0; left: 0; z-index: -10; background-color: #0d0d1a; overflow: hidden; }
        .blob-container { position: absolute; width: 100%; height: 100%; filter: blur(200px); opacity: 0.85; }
        .blob { position: absolute; border-radius: 50%; animation-duration: 40s; animation-iteration-count: infinite; animation-timing-function: ease-in-out; }
        .blob-1 { width: 600px; height: 600px; background: #9333ea; top: -20%; left: -20%; animation-name: move-blob-1; animation-duration: 50s; }
        .blob-2 { width: 700px; height: 700px; background: #a855f7; bottom: -20%; right: -20%; animation-name: move-blob-2; animation-duration: 60s; }
        .blob-3 { width: 450px; height: 450px; background: #ec4899; top: 50%; left: 50%; transform: translate(-50%, -50%); animation-name: move-blob-3; animation-duration: 45s; }
        .blob-4 { width: 800px; height: 800px; background: #ec4899; bottom: -5%; left: 5%; animation-name: move-blob-4; animation-duration: 70s; }
        .blob-5 { width: 500px; height: 500px; background: #c084fc; top: 10%; right: 10%; animation-name: move-blob-5; animation-duration: 55s; }
        @keyframes move-blob-1 { 0% { transform: translate(0, 0) scale(1); opacity: 0.9; } 33% { transform: translate(160px, 130px) scale(1.1); opacity: 0.7; } 66% { transform: translate(-70px, -150px) scale(0.95); opacity: 1; } 100% { transform: translate(0, 0) scale(1); opacity: 0.9; } }
        @keyframes move-blob-2 { 0% { transform: translate(0, 0) scale(1); opacity: 0.8; } 33% { transform: translate(-150px, 80px) scale(1.05); opacity: 1; } 66% { transform: translate(80px, -150px) scale(1.2); opacity: 0.8; } 100% { transform: translate(0, 0) scale(1); opacity: 0.8; } }
        @keyframes move-blob-3 { 0% { transform: translate(-50%, -50%) rotate(0deg) scale(1); } 25% { transform: translate(-65%, -45%) rotate(90deg) scale(1.05); } 50% { transform: translate(-45%, -65%) rotate(180deg) scale(0.95); } 75% { transform: translate(-50%, -50%) rotate(270deg) scale(1.1); } 100% { transform: translate(-50%, -50%) rotate(360deg) scale(1); } }
        @keyframes move-blob-4 { 0% { transform: translate(0, 0) scale(1); } 50% { transform: translate(-180px, -120px) scale(1.1); } 100% { transform: translate(0, 0) scale(1); } }
        @keyframes move-blob-5 { 0% { transform: translate(0, 0) scale(1); } 50% { transform: translate(150px, 180px) scale(0.9); } 100% { transform: translate(0, 0) scale(1); } }
        .flex-center { display: flex; justify-content: center; align-items: center; }
        .flex-col { flex-direction: column; } .flex-grow { flex-grow: 1; } .text-center { text-align: center; } .mx-auto { margin-left: auto; margin-right: auto; } .p-4 { padding: 1rem; } .py-8 { padding-top: 2rem; padding-bottom: 2rem; } .mt-4 { margin-top: 1rem; } .mb-4 { margin-bottom: 1rem; } .mb-2 { margin-bottom: 0.5rem; } .mt-10 { margin-top: 2.5rem; } .space-y-4 > * + * { margin-top: 1rem; } .space-y-8 > * + * { margin-top: 2rem; } .space-x-3 > * + * { margin-left: 0.75rem; } .gap-2 { gap: 0.5rem; } .flex-wrap { flex-wrap: wrap; } .break-words { word-break: break-word; } .flex-shrink-0 { flex-shrink: 0; } .pt-half { padding-top: 0.125rem; } .min-h-0 { min-height: 0; }
        .w-full { width: 100%; } .h-full { height: 100%; } .object-cover { object-fit: cover; } .aspect-video { aspect-ratio: 16 / 9; } .aspect-square { aspect-ratio: 1 / 1; } .relative { position: relative; } .absolute { position: absolute; } .inset-0 { top: 0; right: 0; bottom: 0; left: 0; } .overflow-hidden { overflow: hidden; } .overflow-y-auto { overflow-y: auto; } .rounded-lg { border-radius: 0.5rem; } .rounded-xl { border-radius: 0.75rem; } .rounded-full { border-radius: 9999px; } .max-w-7xl { max-width: 80rem; } .max-w-4xl { max-width: 56rem; } .max-w-3xl { max-width: 48rem; } .max-w-md { max-width: 28rem; } .font-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace; } .font-extrabold { font-weight: 800; } .font-semibold { font-weight: 600; } .text-sm { font-size: 0.875rem; } .text-lg { font-size: 1.125rem; } .text-xl { font-size: 1.25rem; } .text-2xl { font-size: 1.5rem; } .text-3xl { font-size: 1.875rem; } .text-xs { font-size: 0.75rem; } .animate-spin { animation: spin 1s linear infinite; } @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .text-indigo-400 { color: #e9d5ff; } .text-indigo-200 { color: #f0e6ff; } .text-indigo-300 { color: #d8b4fe; } .text-gray-400 { color: #9ca3af; } .text-yellow-400 { color: #facc15; } .text-red-400 { color: #f87171; } .bg-gray-900-50 { background-color: rgba(15, 23, 42, 0.5); } .bg-white-10 { background-color: rgba(255, 255, 255, 0.1); } .bg-black-50 { background-color: rgba(0, 0, 0, 0.5); } .border-white-10 { border-color: rgba(255, 255, 255, 0.1); } .border-indigo-500 { border-color: #c084fc; } .placeholder-text::placeholder { color: #d8b4fe; opacity: 0.8; }
         .bg-red-900 { background-color: #7f1d1d; }
         .bg-opacity-30 { background-color: rgba(127, 29, 29, 0.3); }
        .card { background-color: rgba(30, 41, 59, 0.3); backdrop-filter: blur(8px); box-shadow: 0 15px 30px -5px rgba(0, 0, 0, 0.4); border: 1px solid rgba(255, 255, 255, 0.15); transition: all 0.3s ease; padding: 1.25rem; min-height: 0; border-radius: 0.75rem; }
        .card:hover { transform: scale(1.01); box-shadow: 0 0 25px rgba(216, 180, 254, 0.4); }
        @media (min-width: 640px) { .card-desktop-pad { padding: 2rem; } }
        .chat-card-inner { position: relative; z-index: 10; height: 100%; width: 100%; background-color: rgba(30, 41, 59, 0.5); border-radius: 0.75rem; overflow: hidden; display: flex; flex-direction: column; }
        .chat-input-container { display: flex; align-items: center; gap: 0.75rem; }
        .nav-bar { position: sticky; top: 0; z-index: 20; background-color: rgba(15, 23, 42, 0.9); backdrop-filter: blur(10px); box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3); border-bottom: 1px solid rgba(255, 255, 255, 0.1); flex-shrink: 0; }
        .nav-content { max-width: 85rem; margin-left: auto; margin-right: auto; padding-left: 1rem; padding-right: 1rem; display: flex; justify-content: space-between; align-items: center; height: 4.5rem; }
        .nav-title { font-size: 1.25rem; font-weight: 800; background-image: linear-gradient(to right, #c084fc, #a855f7); -webkit-background-clip: text; background-clip: text; color: transparent; letter-spacing: 0.05em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 50%; }
        .nav-group { display: flex; gap: 0.5rem; }
        @media (min-width: 640px) { .nav-title { font-size: 1.6rem; max-width: none; } .nav-group { gap: 1rem; } }
        .nav-button { display: flex; align-items: center; padding: 0.65rem; border-radius: 9999px; transition: all 0.3s ease; font-size: 0.875rem; min-width: 44px; min-height: 44px; justify-content: center; cursor: pointer; border: none; background: none; }
        .nav-button > svg { width: 1.25rem; height: 1.25rem; } .nav-label { display: none; margin-left: 0.5rem; }
        @media (min-width: 640px) { .nav-button { padding: 0.5rem 1rem; min-width: auto; min-height: auto; justify-content: flex-start; } .nav-button > svg { margin-right: 0.5rem; } .nav-label { display: inline; } }
        .nav-button-active { background-color: #a855f7; color: #fff; box-shadow: 0 0 15px rgba(216, 180, 254, 0.5); }
        .nav-button-inactive { color: #d8b4fe; background-color: transparent; }
        .nav-button-inactive:hover { background-color: rgba(255, 255, 255, 0.1); color: #fff; }
        .form-layout { display: flex; flex-direction: column; gap: 0.75rem; }
        @media (min-width: 768px) { .form-layout { flex-direction: row; gap: 0.75rem; } }
        .input-text { flex-grow: 1; padding: 0.75rem 1rem; border-radius: 0.5rem; background-color: rgba(255, 255, 255, 0.1); color: white; border: 1px solid #c084fc; transition: all 0.2s; font-size: 1rem; }
        .input-text:focus { border-color: #d8b4fe; outline: none; box-shadow: 0 0 0 3px rgba(216, 180, 254, 0.5); background-color: rgba(255, 255, 255, 0.15); }
        .input-chat { background-color: rgba(255, 255, 255, 0.1); }
        .btn-base { display: flex; align-items: center; justify-content: center; padding: 0.75rem 1.25rem; border-radius: 0.5rem; font-weight: 600; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.2); transition: all 0.2s; color: white; white-space: nowrap; cursor: pointer; border: none; }
         .btn-base:disabled { opacity: 0.5; cursor: not-allowed; }
        .btn-indigo { background-color: #a855f7; } .btn-indigo:hover:not(:disabled) { background-color: #9333ea; }
        .btn-green { background-color: #ec4899; } .btn-green:hover:not(:disabled) { background-color: #d946ef; }
        .btn-purple { background-color: #9333ea; } .btn-purple:hover:not(:disabled) { background-color: #7e22ce; }
        .btn-compact-mobile { padding: 0.75rem; width: 44px; } .btn-compact-mobile > svg { margin-right: 0; }
        @media (min-width: 640px) { .btn-compact-mobile { padding: 0.75rem 1rem; width: auto; } .btn-compact-mobile > svg { margin-right: 0.5rem; } }
        .btn-preset { flex-shrink: 0; font-size: 0.875rem; padding: 0.5rem 1rem; border-radius: 9999px; background-color: rgba(216, 180, 254, 0.1); color: #d8b4fe; border: 1px solid #c084fc; transition: all 0.2s; cursor: pointer; }
        .btn-preset:hover:not(:disabled) { background-color: rgba(216, 180, 254, 0.3); box-shadow: 0 0 8px rgba(216, 180, 254, 0.5); }
        .btn-delete { position: absolute; top: 0.5rem; right: 0.5rem; padding: 0.5rem; background-color: rgba(239, 68, 68, 0.8); color: white; border-radius: 9999px; transition: all 0.2s; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.3); border: 1px solid white; cursor: pointer; display: flex; align-items: center; justify-content: center; }
        .btn-delete:hover { background-color: rgba(220, 38, 38, 1); transform: scale(1.1); }
        .custom-scrollbar::-webkit-scrollbar { width: 8px; } .custom-scrollbar::-webkit-scrollbar-track { background: rgba(30, 41, 59, 0.3); border-radius: 4px; } .custom-scrollbar::-webkit-scrollbar-thumb { background: #a855f7; border-radius: 4px; } .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #d8b4fe; }
        .msg-user { display: flex; justify-content: flex-end; } .msg-ai { display: flex; justify-content: flex-start; }
        .bubble-base { max-width: 90%; padding: 0.75rem 1rem; border-radius: 0.75rem; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.2); font-size: 0.875rem; line-height: 1.5; }
        .bubble-user { background: linear-gradient(135deg, #a855f7, #c084fc); color: #fff; border-bottom-right-radius: 0.25rem; border: 1px solid rgba(255, 255, 255, 0.1); }
        .bubble-ai { background-color: #2b3341; color: #f3f4f6; border-top-left-radius: 0.25rem; border: 1px solid #4a5568; }
        @media (min-width: 640px) { .bubble-base { max-width: 75%; } }
         .whitespace-pre-wrap { white-space: pre-wrap; }
        .grid-responsive { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 1.5rem; }
        .line-clamp-3 { overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; }
        .icon-size { width: 1.25rem; height: 1.25rem; flex-shrink: 0; }
        .app-footer { background-color: #0f172a; padding-top: 1rem; padding-bottom: 1rem; border-top: 1px solid rgba(255, 255, 255, 0.1); position: relative; margin-top: auto; flex-shrink: 0; }
        .footer-content { max-width: 80rem; margin-left: auto; margin-right: auto; text-align: center; padding: 0 1rem; }
        .footer-name { font-size: 1.25rem; font-weight: 800; letter-spacing: 0.1em; color: #a855f7; text-transform: uppercase; }
        @media (min-width: 640px) { .sm-text-4xl { font-size: 2.25rem; line-height: 2.5rem; } }
    `;

    // --- Render Logic (Passing Simplified Props) ---
    const renderContent = useMemo(() => {
        switch (activeTab) {
            case 'avatar':
                return <AvatarStudio avatarVideoUrl={avatarVideoUrl} setAvatarVideoUrl={setAvatarVideoUrl} />;
            case 'chatbot':
                return <Chatbot />;
            case 'image':
                return <ImageStudio />;
            default:
                return null;
        }
    }, [activeTab, avatarVideoUrl]);

    return (
        <div className="app-container">
            <style>{APP_CSS}</style>

            <div className="background-fixed">
                <div className="blob-container">
                    <div className="blob blob-1"></div>
                    <div className="blob blob-2"></div>
                    <div className="blob blob-3"></div>
                    <div className="blob blob-4"></div>
                    <div className="blob blob-5"></div>
                </div>
            </div>

            <motion.nav
                className="nav-bar"
                initial={{ y: -72 }}
                animate={{ y: 0 }}
                transition={{ type: "spring", stiffness: 100, duration: 0.5 }}
            >
                <div className="nav-content">
                    <div className="flex-shrink-0">
                        <h1 className="nav-title">
                            Taskeen AI Studio
                        </h1>
                    </div>
                    {/* --- ✅ FIX: Reordered Navbar Tabs --- */}
                    <div className="nav-group">
                        <NavButton
                            icon={ImageIcon}
                            label="Image Studio"
                            isActive={activeTab === 'image'}
                            onClick={() => setActiveTab('image')}
                        />
                        <NavButton
                            icon={Aperture}
                            label="Avatar"
                            isActive={activeTab === 'avatar'}
                            onClick={() => setActiveTab('avatar')}
                        />
                        <NavButton
                            icon={MessageSquare}
                            label="Chatbot"
                            isActive={activeTab === 'chatbot'} 
                            onClick={() => setActiveTab('chatbot')}
                        />
                    </div>
                    {/* --- End of Fix --- */}
                </div>
            </motion.nav>

            <motion.main
                className="py-8 p-4 flex-grow min-h-0"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, delay: 0.1 }}
            >
                <AnimatePresence mode="wait">
                    <motion.div
                        key={activeTab}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ duration: 0.2 }}
                        className="h-full"
                    >
                        {renderContent}
                    </motion.div>
                </AnimatePresence>
            </motion.main>

            <Footer />
        </div>
    );
};

export default App;