# VK Music Web Scraping Proxy Server

A Node.js/Express server that scrapes VK.com web pages to extract music data instead of using the official API. This approach bypasses API restrictions and provides access to VK music data through web scraping.

## How It Works

Instead of using VK's official API (which has restrictions), this proxy:
1. Accepts session data from the mobile app's WebView login
2. Uses that session data to scrape VK web pages (vk.com/audio)
3. Parses HTML using Cheerio to extract music information
4. Returns structured music data to the React Native app

## API Endpoints

- `GET /health` - Health check
- `POST /api/vk/scrape/music` - Scrape user's VK music library
- `POST /api/vk/scrape/search` - Search VK music via web scraping
- `POST /api/vk/check-playable` - Check if song URL is playable
- `POST /api/vk/music` - Legacy endpoint (redirects to scraping)
- `POST /api/vk/music/search` - Legacy search endpoint (redirects to scraping)

## Usage in React Native App

The app now uses session-based authentication instead of OAuth tokens:

1. User logs in via WebView (vk.com/login)
2. App extracts session cookies from WebView
3. Session data is sent to proxy for web scraping
4. Proxy scrapes VK pages using the session cookies

## Scraping Strategy

The server uses multiple parsing methods for robustness:

1. **CSS Selectors**: Tries various selectors for different VK layouts
2. **Data Attributes**: Parses `data-audio` attributes when available  
3. **Regex Fallback**: Uses regex patterns as last resort
4. **Multiple Formats**: Handles both desktop and mobile VK interfaces

## Environment Variables

No environment variables required for basic functionality.

## Security & Legal Notes

- This scrapes public VK pages using user's own session
- Respects VK's rate limiting through single-user sessions
- Only accesses data the logged-in user can normally see
- Consider VK's Terms of Service for your use case

## Quick Deploy Options

### 1. Deploy to Heroku

1. Install Heroku CLI
2. Create a new Heroku app:
   ```bash
   heroku create your-vk-proxy-app
   ```
3. Deploy:
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   heroku git:remote -a your-vk-proxy-app
   git push heroku main
   ```

### 2. Deploy to Railway

1. Connect your GitHub repo to [Railway](https://railway.app)
2. Railway will auto-detect Node.js and deploy
3. Your app will be available at: `https://your-app.up.railway.app`

### 3. Deploy to Render

1. Connect your GitHub repo to [Render](https://render.com)
2. Create a new Web Service
3. Use these settings:
   - Build Command: `npm install`
   - Start Command: `npm start`

### 4. Deploy to Vercel

1. Install Vercel CLI: `npm i -g vercel`
2. Run: `vercel --prod`
3. Your serverless function will be deployed

## Local Development

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Or start production server
npm start
```

## Usage in React Native App

Once deployed, update your React Native app's proxy URL:

```typescript
// In your vkApi.ts, update the PROXY_URL
const PROXY_URL = 'https://your-deployed-proxy.herokuapp.com';
```

## API Endpoints

- `GET /health` - Health check
- `POST /api/vk/music` - Fetch user's VK music
- `POST /api/vk/music/search` - Search VK music
- `POST /api/vk/check-playable` - Check if song URL is playable

## Environment Variables

No environment variables required for basic functionality.

## Security Notes

- This proxy passes VK access tokens to the VK API
- Consider adding rate limiting in production
- Add authentication if needed for your use case
