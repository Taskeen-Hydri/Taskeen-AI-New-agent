// server.js
import 'dotenv/config'; // Loads .env file secrets into process.env
import express from 'express';
import cors from 'cors';
import fetch from 'node-fetch';

// --- CONFIGURATION ---
const app = express();
// Use the PORT environment variable Render provides, or default to 3001 for local
const PORT = process.env.PORT || 3001;

// Load all secret keys from .env
const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY;
const HF_TOKEN = process.env.HF_TOKEN;
const HEYGEN_KEY = process.env.HEYGEN_KEY;

// Define the external API URLs
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${GOOGLE_API_KEY}`;
const HF_API_URL = "https://router.huggingface.co/hf-inference/models/stabilityai/stable-diffusion-xl-base-1.0";

// --- MIDDLEWARE ---

// --- ✅ FIX: Updated CORS configuration ---
// Define the list of origins that are allowed to make requests
const allowedOrigins = [
    'https://taskeen-ai.vercel.app', // Your deployed Vercel frontend
    /http:\/\/localhost:\d+/      // Regex for your local development (e.g., localhost:5173)
];

app.use(cors({
    origin: function (origin, callback) {
        // Allow requests with no origin (like Postman, or server-to-server requests)
        if (!origin) return callback(null, true);
        
        // Check if the request origin is in our allowed list
        if (allowedOrigins.some(allowed => {
            if (allowed instanceof RegExp) {
                return allowed.test(origin); // Test regex
            }
            return allowed === origin; // Test string
        })) {
            // If it's in the list, allow it
            callback(null, true);
        } else {
            // If not, block it with a CORS error
            callback(new Error('This origin is not allowed by CORS'));
        }
    }
}));
// --- End of Fix ---

app.use(express.json());

// --- API ENDPOINTS ---

/**
 * ENDPOINT 1: Gemini Chatbot
 */
app.post('/api/chat', async (req, res) => {
    console.log("Received /api/chat request");
    try {
        const response = await fetch(GEMINI_API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(req.body)
        });

        const data = await response.json();
        if (!response.ok) {
             const errorMsg = data?.error?.message || `Gemini API request failed with status ${response.status}`;
             console.error("Gemini API Error:", errorMsg);
             if (errorMsg.includes('API key not valid')) {
                return res.status(401).json({ error: "Invalid Google API Key configured on the server." });
             }
             return res.status(response.status).json({ error: errorMsg });
        }
        res.json(data);
    } catch (error) {
        console.error("Gemini API proxy error:", error);
        res.status(500).json({ error: "Failed to get response from Gemini due to server error." });
    }
});


/**
 * ENDPOINT 2: Hugging Face Image Generation (FIXED)
 */
app.post('/api/generate-image', async (req, res) => {
    const { prompt } = req.body;
    console.log(`Received /api/generate-image request for prompt: "${prompt}"`);

    if (!HF_TOKEN) {
        console.error("Hugging Face API Error: HF_TOKEN is missing in the .env file.");
        return res.status(500).json({ error: "Hugging Face API token is not configured on the server." });
    }

    try {
        console.log("Calling Hugging Face API...");
        const response = await fetch(HF_API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${HF_TOKEN}`
            },
            body: JSON.stringify({ inputs: prompt }),
             timeout: 60000
        });
        console.log("Hugging Face API response status:", response.status);

        if (!response.ok) {
            let errorBody = await response.text();
             let errorMessage = `Hugging Face API error (${response.status}): ${response.statusText}.`;
             try {
                 const errorJson = JSON.parse(errorBody);
                 errorMessage += ` Error: ${errorJson.error || JSON.stringify(errorJson)}`;
                 if (response.status === 401 || errorJson?.error?.includes("Authorization header is invalid")) {
                     errorMessage = "Hugging Face Authorization Error: The HF_TOKEN in the backend .env file might be missing, invalid, or expired.";
                 }
             } catch (e) {
                 errorMessage += ` Body: ${errorBody}`;
             }
            console.error("Hugging Face API Error Response:", errorMessage);
            throw new Error(errorMessage);
        }

        const imageBlob = await response.blob();
        console.log("Received image blob from Hugging Face. Type:", imageBlob.type, "Size:", imageBlob.size);

        const imageBuffer = Buffer.from(await imageBlob.arrayBuffer());
        console.log("Converted blob to buffer. Size:", imageBuffer.length);

        res.setHeader('Content-Type', imageBlob.type || 'image/jpeg');
        res.send(imageBuffer);
        console.log("Image buffer sent successfully to client.");

    } catch (error) {
        console.error("Hugging Face API proxy error caught:", error);
        res.status(500).json({ error: `Failed to generate image: ${error.message}` });
    }
});


/**
 * ENDPOINT 3: HeyGen Avatar - Start Job (Updated voice_id, Added dimension)
 */
app.post('/api/start-avatar-video', async (req, res) => {
    const { text, avatar_id } = req.body;
     console.log(`Received /api/start-avatar-video request. Avatar ID: ${avatar_id}`);

    if (!HEYGEN_KEY) {
        console.error("HeyGen API Error: HEYGEN_KEY is missing in the .env file.");
        return res.status(500).json({ error: "HeyGen API key is not configured on the server." });
    }
     if (!text || !avatar_id) {
         return res.status(400).json({ error: 'Text and avatar_id are required.' });
     }

    try {
        console.log("Calling HeyGen /v2/video/generate API...");
        // Using v2 endpoint specifically for video generation as per HeyGen docs
        const response = await fetch('https://api.heygen.com/v2/video/generate', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-API-KEY': HEYGEN_KEY
            },
            body: JSON.stringify({
                video_inputs: [{
                    character: {
                        type: "avatar",
                        avatar_id: avatar_id,
                    },
                    voice: {
                        type: "text",
                        input_text: text,
                        voice_id: "cef3bc4e0a84424cafcde6f2cf466c97" // Updated Voice ID
                    }
                }],
                test: true, // Keep test mode potentially enabled
                // --- Requesting 720p resolution for free tier compatibility ---
                dimension: {
                    width: 1280,
                    height: 720
                }
            })
        });
        console.log("HeyGen video/generate response status:", response.status);

        if (!response.ok) {
             const errorBody = await response.text();
             console.error(`HeyGen video/generate API Error (${response.status}): ${errorBody}`);

             if (errorBody.includes("avatar_not_found")) {
                 throw new Error(`HeyGen API error (404): Avatar not found. Please check the avatarId in App.jsx.`);
             }
             if (response.status === 401 || response.status === 403) {
                 throw new Error("HeyGen Authorization Error: The HEYGEN_KEY in the backend .env might be missing or invalid.");
             }
              if (response.status === 404) {
                  throw new Error(`HeyGen API error (${response.status}): Endpoint not found. Double-check the URL in server.js.`);
             }
              if (errorBody.includes("voice_id") && errorBody.includes("invalid") || errorBody.includes("Voice not found")) {
                   throw new Error(`HeyGen Parameter Error (${response.status}): The voice_id used ('cef3bc4e0a84424cafcde6f2cf466c97') might be invalid or unavailable. Please verify using the /v2/voices API endpoint.`);
              }
             if (errorBody.includes("trial_video_limit_exceeded") || response.status === 429) {
                 throw new Error("HeyGen Trial Limit Exceeded: You have reached your daily free video generation limit.");
             }
             throw new Error(`HeyGen API error (${response.status}): ${response.statusText}. Body: ${errorBody}`);
        }

        const data = await response.json();
        if (data.error && data.error.code) {
             console.error("HeyGen video/generate API application error:", data.error);
             throw new Error(`HeyGen Error: ${data.error.message} (Code: ${data.error.code})`);
        }
        if (!data.data || !data.data.video_id) {
            console.error("HeyGen video/generate unexpected response structure:", data);
            throw new Error("HeyGen API did not return the expected video_id.");
        }

        console.log("HeyGen job started successfully. Video ID:", data.data.video_id);
        res.json({ video_id: data.data.video_id });

    } catch (error) {
        console.error("HeyGen Start Job proxy error:", error);
        res.status(500).json({ error: `Failed to start video generation: ${error.message}` });
    }
});

/**
 * ENDPOINT 4: HeyGen Avatar - Check Status (Improved Error Handling)
 */
app.get('/api/avatar-video-status', async (req, res) => {
    const { id } = req.query;

    if (!HEYGEN_KEY) {
        return res.status(500).json({ error: "HeyGen API key is not configured on the server." });
    }
     if (!id) {
         return res.status(400).json({ error: 'Video ID (id) query parameter is required.' });
     }

    try {
        // Using v1 endpoint specifically for checking video status as per HeyGen docs
        const response = await fetch(`https://api.heygen.com/v1/video_status.get?video_id=${id}`, {
            method: 'GET',
            headers: { 'X-API-KEY': HEYGEN_KEY }
        });

         if (!response.ok) {
             const errorBody = await response.text();
             console.error(`HeyGen video_status API Error (${response.status}) for ID ${id}: ${errorBody}`);
              if (response.status === 401 || response.status === 403) {
                 throw new Error("HeyGen Authorization Error: Invalid API Key.");
             }
              if (response.status === 404) {
                 throw new Error(`HeyGen API error (${response.status}): Video status not found (check video ID) or endpoint incorrect.`);
              }
             throw new Error(`HeyGen API error (${response.status}): ${response.statusText}.`);
         }

        const data = await response.json();

        // --- Improved Failure Handling ---
        if (data.code === 100 || data.message?.toLowerCase() === 'success') {
            if (data.data && data.data.status === 'failed') {
                const failureReason = data.data.error?.message || data.data.error?.code || 'Unknown failure reason';
                console.error(`HeyGen video generation failed for ID ${id}. Reason: ${failureReason}`, data.data.error);
                throw new Error(`Video generation failed: ${failureReason}`);
            } else if (!data.data || typeof data.data.status === 'undefined') {
                console.error(`HeyGen video_status unexpected data structure within success response for ID ${id}:`, data);
                throw new Error("HeyGen status API returned unexpected data structure.");
            }
            res.json(data);
        } else {
            const errorMsg = data.message || JSON.stringify(data);
            console.error(`HeyGen video_status API application error for ID ${id}:`, data);
            throw new Error(errorMsg);
        }
        // --- End of Fix ---

    } catch (error) {
        console.error(`HeyGen Status Check proxy error for ID ${id}:`, error);
        res.status(500).json({ error: `Failed to get video status: ${error.message}` });
    }
});


// --- START SERVER ---
app.listen(PORT, () => {
    console.log(`✅ Secure proxy server running on http://localhost:${PORT}`);
    console.log("Ready to proxy requests for Chat, Images, and Avatars.");
     if (!GOOGLE_API_KEY) console.warn("⚠️ GOOGLE_API_KEY not found in .env. Chatbot will likely fail.");
     if (!HF_TOKEN) console.warn("⚠️ HF_TOKEN not found in .env. Image Generation will fail.");
     if (!HEYGEN_KEY) console.warn("⚠️ HEYGEN_KEY not found in .env. Avatar Generation will fail.");
});