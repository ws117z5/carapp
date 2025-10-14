const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');
const cheerio = require('cheerio');
const app = express();
const PORT = process.env.PORT || 3000;

// Enable CORS for all routes
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// VK Web Scraping endpoints
app.post('/api/vk/scrape/music', async (req, res) => {
  try {
    const { sessionData } = req.body;

    if (!sessionData) {
      return res.status(400).json({ error: 'Session data is required' });
    }

    // Parse session data
    let sessionInfo;
    try {
      sessionInfo = typeof sessionData === 'string' ? JSON.parse(sessionData) : sessionData;
    } catch (e) {
      // If it's not JSON, treat as simple session string
      sessionInfo = { cookies: sessionData };
    }

    // Scrape VK music page
    const musicUrl = 'https://vk.com/audio';
    const response = await fetch(musicUrl, {
      headers: {
        'Cookie': sessionInfo.cookies || sessionData,
        'User-Agent': sessionInfo.userAgent || 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.0 Mobile/15E148 Safari/604.1',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Accept-Encoding': 'gzip, deflate',
        'Connection': 'keep-alive'
      }
    });

    if (!response.ok) {
      throw new Error(`VK request failed: ${response.status}`);
    }

    const html = await response.text();
    const tracks = parseVkMusicHtml(html);

    res.json({ tracks });
  } catch (error) {
    console.error('VK Music Scraping Error:', error);
    res.status(500).json({ error: 'Failed to scrape VK music', details: error.message });
  }
});

// VK Music Search scraping
app.post('/api/vk/scrape/search', async (req, res) => {
  try {
    const { sessionData, query } = req.body;

    if (!sessionData) {
      return res.status(400).json({ error: 'Session data is required' });
    }

    if (!query) {
      return res.status(400).json({ error: 'Search query is required' });
    }

    // Parse session data
    let sessionInfo;
    try {
      sessionInfo = typeof sessionData === 'string' ? JSON.parse(sessionData) : sessionData;
    } catch (e) {
      sessionInfo = { cookies: sessionData };
    }

    // Search VK music
    const searchUrl = `https://vk.com/audio?q=${encodeURIComponent(query)}`;
    const response = await fetch(searchUrl, {
      headers: {
        'Cookie': sessionInfo.cookies || sessionData,
        'User-Agent': sessionInfo.userAgent || 'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.0 Mobile/15E148 Safari/604.1',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Accept-Encoding': 'gzip, deflate',
        'Connection': 'keep-alive'
      }
    });

    if (!response.ok) {
      throw new Error(`VK search failed: ${response.status}`);
    }

    const html = await response.text();
    const tracks = parseVkMusicHtml(html);

    res.json({ tracks });
  } catch (error) {
    console.error('VK Search Scraping Error:', error);
    res.status(500).json({ error: 'Failed to search VK music', details: error.message });
  }
});

// Legacy API endpoints (redirect to scraping)
app.post('/api/vk/music', async (req, res) => {
  // Redirect to scraping endpoint
  req.body.sessionData = req.body.access_token;
  return app._router.handle({ ...req, url: '/api/vk/scrape/music', method: 'POST' }, res);
});

app.post('/api/vk/music/search', async (req, res) => {
  // Redirect to scraping endpoint
  req.body.sessionData = req.body.access_token;
  req.body.query = req.body.q;
  return app._router.handle({ ...req, url: '/api/vk/scrape/search', method: 'POST' }, res);
});

// Check if a song URL is playable
app.post('/api/vk/check-playable', async (req, res) => {
  try {
    const { url } = req.body;

    if (!url) {
      return res.status(400).json({ error: 'URL is required' });
    }

    // Simple check - just verify the URL responds with 200
    const response = await fetch(url, { method: 'HEAD' });
    const playable = response.status === 200;

    res.json({ playable });
  } catch (error) {
    console.error('Playability check error:', error);
    res.json({ playable: false });
  }
});

// Function to parse VK music HTML
function parseVkMusicHtml(html) {
  const $ = cheerio.load(html);
  const tracks = [];

  // Try different selectors for VK music elements
  const musicSelectors = [
    '.AudioRow',           // Desktop VK
    '.audio_row',          // Mobile VK
    '.CatalogTrack',       // New VK interface
    '.audio_item',         // Alternative mobile
    '.track',              // Generic track selector
    '[data-audio]'         // Elements with audio data
  ];

  let foundElements = false;

  musicSelectors.forEach(selector => {
    if (foundElements) return;

    const elements = $(selector);
    if (elements.length > 0) {
      foundElements = true;
      
      elements.each((index, element) => {
        try {
          const $el = $(element);
          
          // Extract track information using various methods
          let title = '';
          let artist = '';
          let duration = '';
          let url = '';

          // Try to get title and artist from different attributes
          const dataAudio = $el.attr('data-audio');
          if (dataAudio) {
            try {
              const audioData = JSON.parse(dataAudio);
              title = audioData.title || audioData[3] || '';
              artist = audioData.artist || audioData[4] || '';
              duration = audioData.duration || audioData[5] || 0;
              url = audioData.url || audioData[2] || '';
            } catch (e) {
              // Continue with other methods
            }
          }

          // Fallback: parse from text content and classes
          if (!title || !artist) {
            title = title || $el.find('.audio_title, .track__title, .AudioRow__title').text().trim();
            artist = artist || $el.find('.audio_artist, .track__artist, .AudioRow__artist').text().trim();
            duration = duration || $el.find('.audio_duration, .track__duration').text().trim();
          }

          // Clean up and validate
          if (title && artist) {
            tracks.push({
              id: `track_${index}`,
              title: title.trim(),
              artist: artist.trim(),
              duration: parseDuration(duration),
              url: url || '',
              aid: index,
              owner_id: 0
            });
          }
        } catch (error) {
          console.error('Error parsing track element:', error);
        }
      });
    }
  });

  // If no tracks found with selectors, try regex parsing
  if (tracks.length === 0) {
    console.log('No tracks found with selectors, trying regex...');
    const regexTracks = parseVkMusicWithRegex(html);
    tracks.push(...regexTracks);
  }

  return tracks;
}

// Parse VK music using regex (fallback method)
function parseVkMusicWithRegex(html) {
  const tracks = [];
  
  // Common patterns for VK music data
  const patterns = [
    /"title":"([^"]+)","artist":"([^"]+)"/g,
    /"title":\s*"([^"]+)",\s*"artist":\s*"([^"]+)"/g,
    /data-title="([^"]*)"[^>]*data-artist="([^"]*)"/g,
    /'title':\s*'([^']+)',\s*'artist':\s*'([^']+)'/g
  ];

  patterns.forEach(pattern => {
    let match;
    while ((match = pattern.exec(html)) !== null) {
      if (match[1] && match[2]) {
        tracks.push({
          id: `regex_track_${tracks.length}`,
          title: match[1].trim(),
          artist: match[2].trim(),
          duration: 0,
          url: '',
          aid: tracks.length,
          owner_id: 0
        });
      }
    }
  });

  return tracks;
}

// Helper function to parse duration
function parseDuration(durationStr) {
  if (typeof durationStr === 'number') return durationStr;
  if (!durationStr) return 0;
  
  const match = durationStr.toString().match(/(\d+):(\d+)/);
  if (match) {
    return parseInt(match[1]) * 60 + parseInt(match[2]);
  }
  
  return parseInt(durationStr) || 0;
}

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Server error:', error);
  res.status(500).json({ error: 'Internal server error' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

app.listen(PORT, () => {
  console.log(`VK Scraping Proxy Server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});

module.exports = app;
