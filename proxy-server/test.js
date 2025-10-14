const fetch = require('node-fetch');

// Test script for VK scraping proxy server
async function testProxy() {
  const BASE_URL = 'http://localhost:3000';
  
  console.log('🧪 Testing VK Scraping Proxy Server...\n');

  // Test 1: Health check
  try {
    console.log('1️⃣ Testing health endpoint...');
    const healthResponse = await fetch(`${BASE_URL}/health`);
    const healthData = await healthResponse.json();
    console.log('✅ Health check:', healthData);
  } catch (error) {
    console.error('❌ Health check failed:', error.message);
  }

  // Test 2: Scraping with dummy session data
  try {
    console.log('\n2️⃣ Testing music scraping endpoint...');
    const scrapingResponse = await fetch(`${BASE_URL}/api/vk/scrape/music`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionData: 'dummy_session_data_for_testing'
      })
    });
    
    const scrapingData = await scrapingResponse.json();
    console.log('📄 Scraping response status:', scrapingResponse.status);
    console.log('📄 Scraping response:', scrapingData);
  } catch (error) {
    console.error('❌ Scraping test failed:', error.message);
  }

  // Test 3: Search endpoint
  try {
    console.log('\n3️⃣ Testing search endpoint...');
    const searchResponse = await fetch(`${BASE_URL}/api/vk/scrape/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionData: 'dummy_session_data_for_testing',
        query: 'music'
      })
    });
    
    const searchData = await searchResponse.json();
    console.log('🔍 Search response status:', searchResponse.status);
    console.log('🔍 Search response:', searchData);
  } catch (error) {
    console.error('❌ Search test failed:', error.message);
  }

  console.log('\n✨ Test complete!');
}

// Run tests if called directly
if (require.main === module) {
  testProxy().catch(console.error);
}

module.exports = testProxy;
