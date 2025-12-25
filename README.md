# 📦 T-AI MEDIA

`T-AI MEDIA` is a full-stack web application that provides a unified studio interface for interacting with multiple generative AI services. It features a secure backend proxy to manage API keys and route requests for text, image, and video generation.

This project was built by **Taskeen Hydri**.

## ✨ Features

* **🤖 AI Chatbot:** A responsive chat interface powered by the **Google Gemini API**.
* **🎨 AI Image Studio:** A text-to-image generator using the **Hugging Face (Stability AI) API**.
* **🗣️ AI Avatar Studio:** A text-to-speech video generator using the **HeyGen API** to animate a talking avatar.
* **🔒 Secure Backend Proxy:** A Node.js and Express server that securely manages all API keys and prevents them from being exposed on the frontend.

---

## 🛠️ Tech Stack

### Frontend

* **React:** For building the user interface.
* **Vite:** As the frontend build tool and dev server.
* **Framer Motion:** For UI animations.
* **Lucide React:** For icons.

### Backend

* **Node.js:** As the JavaScript runtime.
* **Express:** For building the proxy server.
* **`node-fetch`:** For making requests to the external AI APIs.
* **`dotenv`:** For managing environment variables.

### Services

* **Google Gemini API**
* **Hugging Face Inference API**
* **HeyGen API**

---

## 🌐 Hosting & Deployment

This project is deployed as a full-stack application:

* **Frontend (Vercel):** The React application is hosted on Vercel.
    * **Live URL:** [**https://taskeen-ai.vercel.app/**](https://taskeen-ai.vercel.app/)
* **Backend (Render):** The Node.js/Express proxy server is hosted on Render.

The backend's `server.js` is configured with CORS to specifically accept requests from the Vercel domain, and the frontend's `App.jsx` is set to automatically switch between the `localhost` URL (for testing) and the live Render URL (for production).

---

## 🚀 Getting Started

To run this project locally, you will need to set up both the backend and frontend components in **two separate terminals**.

### 1. Backend Setup (Terminal 1)

1.  **Navigate to the backend folder:**
    ```sh
    cd T-AI-MEDIA/backend
    ```
2.  **Install dependencies:**
    ```sh
    npm install
    ```
3.  **Create your environment file:**
    Create a file named `.env` in the `backend` directory. This is where you will store your secret API keys.
    ```sh
    touch .env
    ```
4.  **Add API Keys to `.env`:**
    Open the `.env` file and add your API keys. You must get these from their respective service websites.
    ```env
    # Google Gemini API Key
    GOOGLE_API_KEY=YOUR_GEMINI_API_KEY

    # Hugging Face API Token (must have access to stabilityai/stable-diffusion-xl-base-1.0)
    HF_TOKEN=YOUR_HUGGING_FACE_TOKEN

    # HeyGen API Key (from your HeyGen account settings)
    HEYGEN_KEY=YOUR_HEYGEN_API_KEY
    ```
5.  **Start the backend server:**
    ```sh
    node server.js
    ```
    The server should start and log `✅ Secure proxy server running on http://localhost:3001`.

### 2. Frontend Setup (Terminal 2)

1.  **Navigate to the frontend folder:**
    ```sh
    cd T-AI-MEDIA/frontend
    ```
2.  **Install dependencies:**
    ```sh
    npm install
    ```
3.  **Start the frontend dev server:**
    ```sh
    npm run dev
    ```
4.  **Open the app:**
    Open your browser and go to the local URL provided by Vite (usually `http://localhost:5173`).

---

## ⚠️ Important Configuration

### HeyGen Avatar ID

The HeyGen API requires a specific **Avatar ID** for a "look," not an "Avatar Group ID."

To use your own custom avatar (or a different public one):

1.  Log in to [HeyGen](https://app.heygen.com/).
2.  Go to the **"Avatar"** tab.
3.  Click on the specific avatar **look** (the card/picture) you want to use.
4.  Your browser's URL will change to: `https://app.heygen.com/avatar/SOME_ID_HERE`
5.  Copy that `SOME_ID_HERE` from the URL bar.
6.  Open `frontend/src/App.jsx`.
7.  Find the `AvatarStudio` component (around line 164) and paste your copied ID into the `useState`:

    ```javascript
    // frontend/src/App.jsx
    const [avatarId, setAvatarId] = useState("YOUR_COPIED_ID_FROM_URL_BAR");
    ```

### API Free Tiers

This project is configured for free-tier API access. Be aware of the following limitations:
* **HeyGen:** You will likely be limited to a small number of video generations per day (e.g., 5) and a maximum resolution. The `server.js` file is already set to request **720p (1280x720)** to be compatible with the free tier.
* **Hugging Face:** You may encounter rate limits or "model is loading" errors during peak times.
* **Google Gemini:** You may have rate limits on your API key.
