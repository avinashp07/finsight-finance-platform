// server.js
const express = require('express');
const axios = require('axios');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const http = require('http');
const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');
const OpenAI = require('openai');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5001;

// Create HTTP server for both Express and WebSocket
const server = http.createServer(app);

// In-memory cache for better performance (no Redis dependency)
console.log('Using in-memory JavaScript cache for optimal performance');

// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(helmet()); // Security headers
app.use(morgan('dev')); // Logging

// API Keys
const ALPHA_VANTAGE_API_KEY = process.env.ALPHA_VANTAGE_API_KEY || 'QSU552A259E47ZBG';
const FINNHUB_API_KEY = process.env.FINNHUB_API_KEY; // You need to get this from Finnhub.io

// Global news cache to store recent news from WebSockets
let newsCache = {
  general: [], // General financial news
  symbols: {}  // News for specific symbols (e.g., symbols.AAPL = [news items for AAPL])
};

// Maximum news items to keep in cache per category
const NEWS_CACHE_LIMIT = 50;

// Keep track of WebSocket connection to Finnhub
let finnhubWS = null;

// Helper function to add delay between API calls (to respect rate limits)
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

// In-memory JavaScript cache for better performance
const memoryCache = new Map();

function getFromCache(key) {
  const cached = memoryCache.get(key);
  if (!cached) return null;
  
  // Check if cache has expired
  if (Date.now() > cached.expiry) {
    memoryCache.delete(key);
    return null;
  }
  
  return cached.data;
}

function setCache(key, data, ttl = 300) { // 5 minutes default TTL
  const expiry = Date.now() + (ttl * 1000);
  memoryCache.set(key, { data, expiry });
  
  // Clean up expired entries periodically
  if (memoryCache.size > 1000) {
    for (const [k, v] of memoryCache.entries()) {
      if (Date.now() > v.expiry) {
        memoryCache.delete(k);
      }
    }
  }
}



// OpenAI financial insights helper
async function getFinancialInsights(symbol, price, change, changePercent) {
  try {
    const prompt = `Analyze the stock ${symbol} with current price $${price}, change ${change >= 0 ? '+' : ''}${change} (${changePercent >= 0 ? '+' : ''}${changePercent}%). 
    Provide a brief financial insight including:
    1. Technical analysis (2-3 sentences)
    2. Market sentiment (1 sentence)
    3. Key factors affecting the stock (2-3 bullet points)
    4. Short-term outlook (1 sentence)
    
    Keep the response concise and professional.`;

    const completion = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [
        {
          role: "system",
          content: "You are a financial analyst providing concise, professional insights on stock market movements."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      max_tokens: 200,
      temperature: 0.3
    });

    return completion.choices[0].message.content;
  } catch (error) {
    console.error('OpenAI API error:', error);
    return null;
  }
}

// Function to generate dummy stock insights
function generateDummyStockInsights(symbol, price, change, changePercent) {
  const sentiment = changePercent >= 0 ? 'positive' : 'negative';
  const strength = Math.abs(changePercent) > 3 ? 'strong' : Math.abs(changePercent) > 1 ? 'moderate' : 'weak';
  
  return `Technical Analysis: ${symbol} is showing ${strength} ${sentiment} momentum with the current price at $${price.toFixed(2)}. The stock has ${change >= 0 ? 'gained' : 'lost'} ${Math.abs(change).toFixed(2)} points, representing a ${Math.abs(changePercent).toFixed(2)}% ${change >= 0 ? 'increase' : 'decrease'} from the previous close.

Market Sentiment: ${sentiment === 'positive' ? 'Investors are showing confidence in the stock' : 'Market sentiment appears cautious'} as reflected in the current price movement.

Key Factors Affecting the Stock:
• ${sentiment === 'positive' ? 'Strong earnings performance and positive guidance' : 'Mixed earnings results and market uncertainty'}
• ${sentiment === 'positive' ? 'Favorable sector rotation and institutional buying' : 'Sector headwinds and profit-taking pressure'}
• ${sentiment === 'positive' ? 'Positive analyst upgrades and increased target prices' : 'Analyst downgrades and reduced price targets'}

Short-term Outlook: ${sentiment === 'positive' ? 'The stock appears poised for continued upward movement' : 'The stock may face continued pressure in the near term'} based on current technical indicators and market conditions.`;
}

// Function to generate dummy search results
function generateDummySearchResults(keywords) {
  const searchTerm = keywords.toLowerCase();
  
  // Popular stocks that might match the search
  const popularStocks = [
    { symbol: 'AAPL', name: 'Apple Inc.', type: 'Common Stock', region: 'United States', currency: 'USD' },
    { symbol: 'MSFT', name: 'Microsoft Corporation', type: 'Common Stock', region: 'United States', currency: 'USD' },
    { symbol: 'AMZN', name: 'Amazon.com Inc.', type: 'Common Stock', region: 'United States', currency: 'USD' },
    { symbol: 'GOOGL', name: 'Alphabet Inc Class A', type: 'Common Stock', region: 'United States', currency: 'USD' },
    { symbol: 'META', name: 'Meta Platforms Inc.', type: 'Common Stock', region: 'United States', currency: 'USD' },
    { symbol: 'TSLA', name: 'Tesla Inc.', type: 'Common Stock', region: 'United States', currency: 'USD' },
    { symbol: 'NVDA', name: 'NVIDIA Corporation', type: 'Common Stock', region: 'United States', currency: 'USD' },
    { symbol: 'BRK-B', name: 'Berkshire Hathaway Inc.', type: 'Common Stock', region: 'United States', currency: 'USD' },
    { symbol: 'JPM', name: 'JPMorgan Chase & Co.', type: 'Common Stock', region: 'United States', currency: 'USD' },
    { symbol: 'V', name: 'Visa Inc. Class A', type: 'Common Stock', region: 'United States', currency: 'USD' },
    { symbol: 'WMT', name: 'Walmart Inc.', type: 'Common Stock', region: 'United States', currency: 'USD' },
    { symbol: 'PG', name: 'Procter & Gamble Company', type: 'Common Stock', region: 'United States', currency: 'USD' },
    { symbol: 'JNJ', name: 'Johnson & Johnson', type: 'Common Stock', region: 'United States', currency: 'USD' },
    { symbol: 'MA', name: 'Mastercard Inc.', type: 'Common Stock', region: 'United States', currency: 'USD' },
    { symbol: 'UNH', name: 'UnitedHealth Group Inc.', type: 'Common Stock', region: 'United States', currency: 'USD' }
  ];
  
  // Filter stocks based on search keywords
  const filteredStocks = popularStocks.filter(stock => 
    stock.symbol.toLowerCase().includes(searchTerm) ||
    stock.name.toLowerCase().includes(searchTerm)
  );
  
  // If no exact matches, return some popular stocks
  if (filteredStocks.length === 0) {
    return popularStocks.slice(0, 5);
  }
  
  return filteredStocks;
}

// DUMMY DATA (fallback only)
const DUMMY_INDICES = [
  { name: 'S&P 500', value: '5,621.32', change: '+12.34', changePercent: '+0.22%' },
  { name: 'Dow 30', value: '38,432.21', change: '-45.67', changePercent: '-0.12%' },
  { name: 'Nasdaq', value: '17,762.55', change: '+83.91', changePercent: '+0.47%' },
  { name: 'Russell 2000', value: '2,155.09', change: '+7.81', changePercent: '+0.36%' },
  { name: 'VIX', value: '15.32', change: '-0.42', changePercent: '-2.67%' },
  { name: 'NYSE', value: '18,235.76', change: '+21.45', changePercent: '+0.12%' },
  { name: 'Gold', value: '2,364.80', change: '+15.20', changePercent: '+0.65%' },
  { name: 'Oil', value: '78.42', change: '-1.23', changePercent: '-1.54%' },
  { name: '10-Yr Bond', value: '4.42', change: '+0.03', changePercent: '+0.68%' },
  { name: 'EUR/USD', value: '1.0832', change: '+0.0024', changePercent: '+0.22%' }
];

const DUMMY_TRENDING_STOCKS = [
  { symbol: 'AAPL', name: 'Apple Inc.', price: 182.32, change: +3.41, changePercent: +1.91 },
  { symbol: 'NVDA', name: 'NVIDIA Corporation', price: 862.89, change: +24.52, changePercent: +2.93 },
  { symbol: 'MSFT', name: 'Microsoft Corporation', price: 421.43, change: +5.17, changePercent: +1.24 },
  { symbol: 'TSLA', name: 'Tesla, Inc.', price: 173.58, change: -6.42, changePercent: -3.57 },
  { symbol: 'META', name: 'Meta Platforms, Inc.', price: 471.89, change: +8.23, changePercent: +1.78 },
  { symbol: 'AMZN', name: 'Amazon.com, Inc.', price: 178.75, change: +1.25, changePercent: +0.70 },
  { symbol: 'GOOGL', name: 'Alphabet Inc.', price: 164.37, change: -0.93, changePercent: -0.56 },
  { symbol: 'V', name: 'Visa Inc.', price: 275.62, change: +1.87, changePercent: +0.68 },
  { symbol: 'JPM', name: 'JPMorgan Chase & Co.', price: 198.47, change: -2.34, changePercent: -1.17 },
  { symbol: 'WMT', name: 'Walmart Inc.', price: 59.86, change: +0.45, changePercent: +0.76 },
  { symbol: 'PG', name: 'Procter & Gamble Co.', price: 162.34, change: +0.23, changePercent: +0.14 },
  { symbol: 'MA', name: 'Mastercard Incorporated', price: 446.78, change: -1.23, changePercent: -0.27 }
];

const DUMMY_STOCK_QUOTE = {
  symbol: 'AAPL',
  price: 182.32,
  change: 3.41,
  changePercent: 1.91,
  high: 184.95,
  low: 180.17,
  open: 180.29,
  previousClose: 178.91,
  volume: 48921345,
  latestTradingDay: '2025-04-18'
};

const DUMMY_COMPANY_OVERVIEW = {
    Symbol: 'AAPL',
    AssetType: 'Common Stock',
    Name: 'Apple Inc.',
    Description: 'Apple Inc. designs, manufactures, and markets smartphones, personal computers, tablets, wearables, and accessories worldwide. It also sells various related services. The company offers iPhone, a line of smartphones; Mac, a line of personal computers; iPad, a line of multi-purpose tablets; and wearables, home, and accessories comprising AirPods, Apple TV, Apple Watch, Beats products, and HomePod.',
    Exchange: 'NASDAQ',
    Currency: 'USD',
    Country: 'USA',
    Sector: 'Technology',
    Industry: 'Consumer Electronics',
    MarketCapitalization: '2848172851200',
    EBITDA: '126382000000',
    PERatio: '30.37',
    PEGRatio: '2.83',
    DividendYield: '0.0046',
    EPS: '6.01',
    RevenuePerShareTTM: '24.11',
    ProfitMargin: '0.252',
    OperatingMarginTTM: '0.295',
    ReturnOnAssetsTTM: '0.193',
    ReturnOnEquityTTM: '0.876',
    RevenueTTM: '383934000000',
    GrossProfitTTM: '169760000000',
    DilutedEPSTTM: '6.01',
    QuarterlyEarningsGrowthYOY: '0.136',
    QuarterlyRevenueGrowthYOY: '0.049',
    AnalystTargetPrice: '195.27',
    TrailingPE: '30.37',
    ForwardPE: '28.17',
    PriceToSalesRatioTTM: '7.42',
    PriceToBookRatio: '38.07',
    EVToRevenue: '7.32',
    EVToEBITDA: '22.25',
    Beta: '1.23',
    '52WeekHigh': '199.62',
    '52WeekLow': '154.15',
    '50DayMovingAverage': '176.35',
    '200DayMovingAverage': '182.76',
    SharesOutstanding: '15634200000',
    DividendDate: '2025-05-15',
    ExDividendDate: '2025-04-28'
  };

// Function to generate dummy time series data
function generateDummyTimeSeries(symbol, interval) {
  const dataPoints = [];
  const basePrice = 150 + Math.random() * 100; // Random base price
  let currentPrice = basePrice;
  
  // Determine number of data points based on interval
  let numPoints;
  switch (interval) {
    case '1D':
      numPoints = 24; // 24 5-min intervals
      break;
    case '1W':
      numPoints = 7;
      break;
    case '1M':
      numPoints = 30;
      break;
    case '3M':
      numPoints = 90;
      break;
    case '6M':
      numPoints = 180;
      break;
    case 'YTD':
      numPoints = 120;
      break;
    case '1Y':
      numPoints = 365;
      break;
    case '5Y':
      numPoints = 260;
      break;
    case 'MAX':
      numPoints = 1000;
      break;
    default:
      numPoints = 30;
  }
  
  for (let i = 0; i < numPoints; i++) {
    // Create realistic price movement
    const volatility = 0.02; // 2% daily volatility
    const randomChange = (Math.random() - 0.5) * volatility * currentPrice;
    currentPrice += randomChange;
    
    // Ensure price doesn't go negative
    currentPrice = Math.max(currentPrice, 1);
    
    const date = new Date();
    date.setDate(date.getDate() - (numPoints - i));
    
    dataPoints.push({
      name: date.toISOString().split('T')[0],
      value: parseFloat(currentPrice.toFixed(2))
    });
  }
  
  return dataPoints;
}

const DUMMY_TIME_SERIES = Array(100).fill(0).map((_, index) => {
  const date = new Date();
  date.setDate(date.getDate() - (100 - index));
  
  // Create a slightly varying stock price pattern
  const baseValue = 180;
  const randomWalk = Math.sin(index / 10) * 20 + Math.random() * 10 - 5;
  
  return {
    name: date.toISOString().split('T')[0],
    value: baseValue + randomWalk
  };
});

const DUMMY_SEARCH_RESULTS = [
  { symbol: 'AAPL', name: 'Apple Inc.', type: 'Common Stock', region: 'United States', currency: 'USD' },
  { symbol: 'AAPL.LON', name: 'Apple Inc.', type: 'Common Stock', region: 'United Kingdom', currency: 'GBP' },
  { symbol: 'AAPL.FRK', name: 'Apple Inc.', type: 'Common Stock', region: 'Frankfurt', currency: 'EUR' },
  { symbol: 'AAPLF', name: 'Apple Inc. CEDEAR', type: 'CEDEAR', region: 'Argentina', currency: 'ARS' },
  { symbol: 'AAPL34.SAO', name: 'Apple Inc. - BDR', type: 'BDR', region: 'Brazil', currency: 'BRL' }
];

const DUMMY_NEWS = [
  {
    id: 'dummy-1',
    title: 'Apple Announces New MacBook Pro with M3 Ultra Chip',
    time: '2025-04-19 09:30:00',
    content: 'Apple today unveiled its latest MacBook Pro featuring the new M3 Ultra chip, promising unprecedented performance and battery life improvements.',
    url: 'https://example.com/apple-m3-ultra',
    source: 'TechCrunch',
    timeAgo: '2h ago',
    sentiment: 'Bullish',
    relatedSymbols: ['AAPL']
  },
  {
    id: 'dummy-2',
    title: 'Federal Reserve Signals Potential Rate Cut in June Meeting',
    time: '2025-04-18 14:45:00',
    content: 'The Federal Reserve has indicated it may cut interest rates at its upcoming June meeting, citing moderating inflation and steady economic growth.',
    url: 'https://example.com/fed-rate-cut',
    source: 'Wall Street Journal',
    timeAgo: '18h ago',
    sentiment: 'Neutral',
    relatedSymbols: []
  },
  {
    id: 'dummy-3',
    title: 'NVIDIA Partners with Leading Automakers on Next-Gen Self-Driving Technology',
    time: '2025-04-18 11:20:00',
    content: 'NVIDIA announced partnerships with five major automakers to develop advanced autonomous driving systems using its latest AI chips.',
    url: 'https://example.com/nvidia-auto-partnerships',
    source: 'Reuters',
    timeAgo: '22h ago',
    sentiment: 'Bullish',
    relatedSymbols: ['NVDA', 'TSLA', 'F', 'GM', 'TM']
  },
  {
    id: 'dummy-4',
    title: 'Oil Prices Drop on Increasing U.S. Inventory Reports',
    time: '2025-04-18 08:15:00',
    content: 'Crude oil prices fell more than 2% after U.S. government data showed an unexpected build in petroleum inventories last week.',
    url: 'https://example.com/oil-prices-drop',
    source: 'Bloomberg',
    timeAgo: '1d ago',
    sentiment: 'Bearish',
    relatedSymbols: ['XOM', 'CVX', 'COP']
  },
  {
    id: 'dummy-5',
    title: 'Amazon Expands Healthcare Initiative with New Clinic Acquisitions',
    time: '2025-04-17 16:30:00',
    content: 'Amazon is expanding its healthcare footprint by acquiring a network of primary care clinics across major U.S. cities.',
    url: 'https://example.com/amazon-healthcare',
    source: 'CNBC',
    timeAgo: '1d ago',
    sentiment: 'Bullish',
    relatedSymbols: ['AMZN', 'CVS', 'WBA']
  },
  {
    id: 'dummy-6',
    title: 'Tesla Reports Record Q1 Vehicle Deliveries Despite Supply Chain Challenges',
    time: '2025-04-17 10:00:00',
    content: 'Tesla delivered a record number of vehicles in the first quarter of 2025, exceeding analyst expectations despite ongoing supply chain issues.',
    url: 'https://example.com/tesla-deliveries',
    source: 'Financial Times',
    timeAgo: '2d ago',
    sentiment: 'Bullish',
    relatedSymbols: ['TSLA']
  },
  {
    id: 'dummy-7',
    title: 'Microsoft Azure Revenue Grows 35% Year-Over-Year',
    time: '2025-04-16 15:45:00',
    content: 'Microsoft reported strong cloud growth with Azure revenue increasing 35% compared to the same period last year, driven by AI workloads.',
    url: 'https://example.com/microsoft-azure-growth',
    source: 'ZDNet',
    timeAgo: '3d ago',
    sentiment: 'Bullish',
    relatedSymbols: ['MSFT']
  },
  {
    id: 'dummy-8',
    title: 'U.S. Housing Starts Fall to Two-Year Low as Mortgage Rates Remain Elevated',
    time: '2025-04-16 09:15:00',
    content: 'U.S. housing starts dropped to their lowest level in two years as high mortgage rates continue to weigh on the housing market.',
    url: 'https://example.com/housing-starts',
    source: 'MarketWatch',
    timeAgo: '3d ago',
    sentiment: 'Bearish',
    relatedSymbols: ['LEN', 'DHI', 'PHM', 'TOL']
  },
  {
    id: 'dummy-9',
    title: 'Meta Plans to Double AI Infrastructure Investment This Year',
    time: '2025-04-15 14:20:00',
    content: 'Meta Platforms announced plans to double its investment in AI infrastructure this year to support advanced generative AI features across its apps.',
    url: 'https://example.com/meta-ai-investment',
    source: 'The Information',
    timeAgo: '4d ago',
    sentiment: 'Bullish',
    relatedSymbols: ['META', 'NVDA', 'AMD']
  },
  {
    id: 'dummy-10',
    title: 'Semiconductor Industry Set for Strong Growth as Chip Demand Continues to Rise',
    time: '2025-04-15 11:30:00',
    content: 'The global semiconductor industry is forecasted to grow by 15% this year as demand for chips used in AI, data centers, and automotive continues to rise.',
    url: 'https://example.com/semiconductor-growth',
    source: 'Nikkei Asia',
    timeAgo: '4d ago',
    sentiment: 'Bullish',
    relatedSymbols: ['NVDA', 'AMD', 'INTC', 'TSM', 'MU']
  }
];

// Initialize news cache with dummy data
newsCache.general = [...DUMMY_NEWS];
DUMMY_NEWS.forEach(news => {
  if (news.relatedSymbols && news.relatedSymbols.length > 0) {
    news.relatedSymbols.forEach(symbol => {
      if (!newsCache.symbols[symbol]) {
        newsCache.symbols[symbol] = [];
      }
      newsCache.symbols[symbol].push(news);
    });
  }
});

// WebSocket server setup for client connections
const wss = new WebSocket.Server({ server });

// Store connected clients with their subscriptions
const clients = new Map();

// WebSocket connection handler
wss.on('connection', (ws) => {
  const clientId = uuidv4();
  
  // Store client connection with metadata
  clients.set(ws, { 
    id: clientId,
    subscribedSymbols: new Set(),
    subscribedToGeneral: true // Subscribe to general news by default
  });
  
  console.log(`Client connected (ID: ${clientId}), total connections: ${clients.size}`);

  // Send initial news data immediately upon connection
  sendInitialNewsData(ws);

  // Handle client messages (subscriptions/unsubscriptions)
  ws.on('message', (message) => {
    try {
      // Handle both string and Buffer message types
      const messageStr = message instanceof Buffer ? message.toString() : message;
      const data = JSON.parse(messageStr);
      const clientData = clients.get(ws);
      
      if (!clientData) {
        console.error('Received message from client not in clients map');
        return;
      }
      
      switch (data.action) {
        case 'subscribe':
          if (data.type === 'symbol' && data.symbol) {
            // Subscribe to specific symbol
            clientData.subscribedSymbols.add(data.symbol);
            console.log(`Client ${clientId} subscribed to ${data.symbol}`);
            
            // Send existing news for this symbol
            if (newsCache.symbols[data.symbol]) {
              ws.send(JSON.stringify({
                type: 'news',
                category: 'symbol',
                symbol: data.symbol,
                data: newsCache.symbols[data.symbol].slice(0, 20) // Send latest 20 news items
              }));
            }
          } else if (data.type === 'general') {
            // Subscribe to general news
            clientData.subscribedToGeneral = true;
            console.log(`Client ${clientId} subscribed to general news`);
          }
          break;
          
        case 'unsubscribe':
          if (data.type === 'symbol' && data.symbol) {
            // Unsubscribe from specific symbol
            clientData.subscribedSymbols.delete(data.symbol);
            console.log(`Client ${clientId} unsubscribed from ${data.symbol}`);
          } else if (data.type === 'general') {
            // Unsubscribe from general news
            clientData.subscribedToGeneral = false;
            console.log(`Client ${clientId} unsubscribed from general news`);
          }
          break;
          
        case 'ping':
          // Respond with a pong to keep connection alive
          ws.send(JSON.stringify({ type: 'pong', time: new Date().toISOString() }));
          break;
          
        default:
          console.log(`Received unknown action from client ${clientId}:`, data.action);
      }
    } catch (error) {
      console.error('Error processing WebSocket message:', error);
    }
  });

  // Handle client disconnection
  ws.on('close', () => {
    clients.delete(ws);
    console.log(`Client disconnected (ID: ${clientId}), remaining connections: ${clients.size}`);
  });

  // Handle errors
  ws.on('error', (error) => {
    console.error(`WebSocket error for client ${clientId}:`, error);
    // Don't remove the client here, let the 'close' event handle it
  });
});

// Function to send initial news data to a newly connected client
function sendInitialNewsData(ws) {
  const clientData = clients.get(ws);
  if (!clientData) return;
  
  try {
    // Send general news
    ws.send(JSON.stringify({
      type: 'news',
      category: 'general',
      data: newsCache.general.slice(0, 20) // Send latest 20 general news items
    }));
    
    // Also send a welcome message
    ws.send(JSON.stringify({
      type: 'info',
      message: `Connected to financial news WebSocket server (ID: ${clientData.id})`
    }));
  } catch (error) {
    console.error('Error sending initial news data:', error);
  }
}

// Function to broadcast news to all subscribed clients
function broadcastNews(newsItem) {
  if (!newsItem || !newsItem.id) return;
  
  try {
    // Add the news item to our cache
    if (!newsCache.general.some(item => item.id === newsItem.id)) {
      newsCache.general.unshift(newsItem);
      newsCache.general = newsCache.general.slice(0, NEWS_CACHE_LIMIT);
    }
    
    // Add to symbol-specific caches
    if (newsItem.relatedSymbols && newsItem.relatedSymbols.length > 0) {
      newsItem.relatedSymbols.forEach(symbol => {
        if (!newsCache.symbols[symbol]) {
          newsCache.symbols[symbol] = [];
        }
        if (!newsCache.symbols[symbol].some(item => item.id === newsItem.id)) {
          newsCache.symbols[symbol].unshift(newsItem);
          newsCache.symbols[symbol] = newsCache.symbols[symbol].slice(0, NEWS_CACHE_LIMIT);
        }
      });
    }
    
    // Broadcast to all relevant clients
    clients.forEach((clientData, ws) => {
      if (ws.readyState === WebSocket.OPEN) {
        // Send to clients subscribed to general news
        if (clientData.subscribedToGeneral) {
          ws.send(JSON.stringify({
            type: 'news',
            category: 'general',
            data: [newsItem]
          }));
        }
        
        // Send to clients subscribed to specific symbols
        if (newsItem.relatedSymbols && newsItem.relatedSymbols.length > 0) {
          newsItem.relatedSymbols.forEach(symbol => {
            if (clientData.subscribedSymbols.has(symbol)) {
              ws.send(JSON.stringify({
                type: 'news',
                category: 'symbol',
                symbol: symbol,
                data: [newsItem]
              }));
            }
          });
        }
      }
    });
  } catch (error) {
    console.error('Error broadcasting news:', error);
  }
}

// Connect to Finnhub WebSocket for real-time financial news
function connectToFinnhubWebSocket() {
  if (!FINNHUB_API_KEY) {
    console.warn('Finnhub API key not found, cannot connect to Finnhub WebSocket. Using simulated news instead.');
    startNewsSimulator();
    return;
  }
  
  try {
    console.log('Connecting to Finnhub WebSocket...');
    
    // Create WebSocket connection to Finnhub
    const ws = new WebSocket(`wss://ws.finnhub.io?token=${FINNHUB_API_KEY}`);
    
    ws.on('open', () => {
      console.log('Connected to Finnhub WebSocket');
      finnhubWS = ws;
      
      // Subscribe to news
      ws.send(JSON.stringify({ type: 'subscribe', symbol: 'news' }));
      
      // Also subscribe to major tickers' news
      const majorTickers = ['AAPL', 'MSFT', 'AMZN', 'GOOGL', 'META', 'TSLA', 'NVDA'];
      majorTickers.forEach(ticker => {
        ws.send(JSON.stringify({ type: 'subscribe', symbol: ticker }));
      });
      
      console.log('Subscribed to news and major tickers on Finnhub');
    });
    
    ws.on('message', (data) => {
      try {
        const parsedData = JSON.parse(data);
        
        // Check if it's a news message
        if (parsedData.type === 'news') {
          parsedData.data.forEach(newsData => {
            // Process news from Finnhub
            const newsItem = {
              id: `finnhub-${newsData.id || Date.now()}`,
              title: newsData.headline,
              time: new Date(newsData.datetime * 1000).toLocaleString(),
              content: newsData.summary,
              url: newsData.url,
              source: newsData.source,
              timeAgo: getTimeAgo(newsData.datetime * 1000),
              sentiment: determineSentiment(newsData.headline + ' ' + newsData.summary),
              relatedSymbols: newsData.related ? newsData.related.split(',') : []
            };
            
            // Broadcast the news to clients
            broadcastNews(newsItem);
          });
        }
      } catch (error) {
        console.error('Error processing Finnhub WebSocket message:', error);
      }
    });
    
    ws.on('error', (error) => {
      console.error('Finnhub WebSocket error:', error);
    });
    
    ws.on('close', () => {
      console.log('Finnhub WebSocket connection closed, attempting to reconnect...');
      finnhubWS = null;
      setTimeout(connectToFinnhubWebSocket, 5000);
    });
    
    // Set up a ping interval to keep the connection alive
    const pingInterval = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'ping' }));
      } else {
        clearInterval(pingInterval);
      }
    }, 30000);
  } catch (error) {
    console.error('Error connecting to Finnhub WebSocket:', error);
    setTimeout(connectToFinnhubWebSocket, 10000);
  }
}

// Fetch news from Finnhub API (REST) to populate initial news cache
async function fetchInitialNewsFromFinnhub() {
  if (!FINNHUB_API_KEY) {
    console.warn('Finnhub API key not found, cannot fetch initial news from Finnhub API');
    return;
  }
  
  try {
    console.log('Fetching initial news from Finnhub API...');
    
    // Fetch market news
    const response = await axios.get('https://finnhub.io/api/v1/news', {
      params: {
        category: 'general',
        token: FINNHUB_API_KEY
      }
    });
    
    if (response.data && Array.isArray(response.data)) {
      // Process news from Finnhub
      const newsItems = response.data.map(newsData => ({
        id: `finnhub-${newsData.id || Date.now()}`,
        title: newsData.headline,
        time: new Date(newsData.datetime * 1000).toLocaleString(),
        content: newsData.summary,
        url: newsData.url,
        source: newsData.source,
        timeAgo: getTimeAgo(newsData.datetime * 1000),
        sentiment: determineSentiment(newsData.headline + ' ' + newsData.summary),
        relatedSymbols: newsData.related ? newsData.related.split(',') : []
      }));
      
      // Add to news cache
      newsItems.forEach(newsItem => {
        // Add to general news
        if (!newsCache.general.some(item => item.id === newsItem.id)) {
          newsCache.general.unshift(newsItem);
        }
        
        // Add to symbol-specific news
        if (newsItem.relatedSymbols && newsItem.relatedSymbols.length > 0) {
          newsItem.relatedSymbols.forEach(symbol => {
            if (!newsCache.symbols[symbol]) {
              newsCache.symbols[symbol] = [];
            }
            if (!newsCache.symbols[symbol].some(item => item.id === newsItem.id)) {
              newsCache.symbols[symbol].unshift(newsItem);
            }
          });
        }
      });
      
      // Limit cache size
      newsCache.general = newsCache.general.slice(0, NEWS_CACHE_LIMIT);
      Object.keys(newsCache.symbols).forEach(symbol => {
        newsCache.symbols[symbol] = newsCache.symbols[symbol].slice(0, NEWS_CACHE_LIMIT);
      });
      
      console.log(`Added ${newsItems.length} initial news items from Finnhub API`);
    }
  } catch (error) {
    console.error('Error fetching initial news from Finnhub API:', error);
  }
}

// Simulate news updates if real WebSockets are not available
function startNewsSimulator() {
  // Only start simulator if Finnhub connection isn't available
  if (!finnhubWS) {
    console.log('Starting news simulator for development purposes');
    
    // Generate a new simulated news item every 20-40 seconds
    const simulateInterval = setInterval(() => {
      // Only continue simulation if we still don't have real connections
      if (!finnhubWS) {
        const simulatedNews = generateSimulatedNewsItem();
        broadcastNews(simulatedNews);
      } else {
        console.log('Real news connections established, stopping simulator');
        clearInterval(simulateInterval);
      }
    }, Math.random() * 20000 + 20000); // Random interval between 20-40 seconds
  }
}

// Generate a simulated news item
function generateSimulatedNewsItem() {
  const symbols = DUMMY_TRENDING_STOCKS.map(stock => stock.symbol);
  const companies = DUMMY_TRENDING_STOCKS.map(stock => stock.name);
  
  // Topics for news headlines
  const topics = [
    'Reports Strong Quarterly Results',
    'Announces New Product Line',
    'Expands into New Markets',
    'Faces Regulatory Scrutiny',
    'Completes Strategic Acquisition',
    'Partners with Tech Giant',
    'Raises Guidance for Fiscal Year',
    'Cuts Jobs Amid Restructuring',
    'Invests in AI Development',
    'Boosts Dividend and Announces Share Buyback'
  ];
  
  // Pick a random company/symbol
  const randomIndex = Math.floor(Math.random() * symbols.length);
  const symbol = symbols[randomIndex];
  const company = companies[randomIndex];
  
  // Pick a random topic
  const topic = topics[Math.floor(Math.random() * topics.length)];
  
  // Generate sentiment-biased content
  let sentiment;
  if (['Strong', 'New', 'Expands', 'Completes', 'Partners', 'Raises', 'Invests', 'Boosts'].some(word => topic.includes(word))) {
    sentiment = 'Bullish';
  } else if (['Scrutiny', 'Cuts', 'Restructuring'].some(word => topic.includes(word))) {
    sentiment = 'Bearish';
  } else {
    sentiment = 'Neutral';
  }
  
  // Related symbols - the main one plus 0-2 random others
  const relatedSymbols = [symbol];
  const otherSymbols = symbols.filter(s => s !== symbol);
  if (Math.random() > 0.5) {
    relatedSymbols.push(otherSymbols[Math.floor(Math.random() * otherSymbols.length)]);
  }
  
  // Content sources
  const sources = ['Finnhub', 'Reuters', 'Bloomberg', 'CNBC', 'Wall Street Journal', 'Financial Times'];
  const source = sources[Math.floor(Math.random() * sources.length)];
  
  // Create the news item
  return {
    id: `sim-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    title: `${company} ${topic}`,
    time: new Date().toLocaleString(),
    content: `${company} (${symbol}) ${topic.toLowerCase()} today, according to sources familiar with the matter. This development could impact the company's financial outlook for the coming quarters.`,
    url: `https://example.com/${symbol.toLowerCase()}-news-${Date.now()}`,
    source: source,
    timeAgo: 'Just now',
    sentiment: sentiment,
    relatedSymbols: relatedSymbols
  };
}

// Helper function to determine sentiment from text
function determineSentiment(text) {
  if (!text) return 'Neutral';
  
  const text_lower = text.toLowerCase();
  
  const bullishTerms = ['rise', 'up', 'gain', 'grow', 'positive', 'exceed', 'beat', 'higher', 'record', 'strong', 'surged', 'jumped', 'rallied', 'outperform', 'boost'];
  const bearishTerms = ['fall', 'down', 'drop', 'decline', 'negative', 'miss', 'lower', 'weak', 'concern', 'crisis', 'plunge', 'tumble', 'slump', 'underperform', 'cut'];
  
  let bullishCount = 0;
  let bearishCount = 0;
  
  bullishTerms.forEach(term => {
    if (text_lower.includes(term)) bullishCount++;
  });
  
  bearishTerms.forEach(term => {
    if (text_lower.includes(term)) bearishCount++;
  });
  
  if (bullishCount > bearishCount) return 'Bullish';
  if (bearishCount > bullishCount) return 'Bearish';
  return 'Neutral';
}

// Helper function to format time ago
function getTimeAgo(timestamp) {
  const seconds = Math.floor((new Date() - new Date(timestamp)) / 1000);
  
  let interval = Math.floor(seconds / 31536000);
  if (interval > 1) return interval + 'y ago';
  
  interval = Math.floor(seconds / 2592000);
  if (interval > 1) return interval + 'mo ago';
  
  interval = Math.floor(seconds / 86400);
  if (interval > 1) return interval + 'd ago';
  
  interval = Math.floor(seconds / 3600);
  if (interval > 1) return interval + 'h ago';
  
  interval = Math.floor(seconds / 60);
  if (interval > 1) return interval + 'm ago';
  
  return 'Just now';
}

// Regular API routes

// Get stock quote - real-time data, no caching needed
app.get('/api/stocks/quote/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;

    const response = await axios.get(`https://www.alphavantage.co/query`, {
      params: {
        function: 'GLOBAL_QUOTE',
        symbol,
        apikey: ALPHA_VANTAGE_API_KEY
      }
    });
    
    const quote = response.data['Global Quote'];
    
    if (!quote || Object.keys(quote).length === 0) {
      return res.status(404).json({ error: 'Stock not found or API limit reached' });
    }
    
    // Transform the data to match our frontend expectations
    const formattedData = {
      symbol,
      price: parseFloat(quote['05. price']),
      change: parseFloat(quote['09. change']),
      changePercent: parseFloat(quote['10. change percent'].replace('%', '')),
      high: parseFloat(quote['03. high']),
      low: parseFloat(quote['04. low']),
      open: parseFloat(quote['02. open']),
      previousClose: parseFloat(quote['08. previous close']),
      volume: parseInt(quote['06. volume']),
      latestTradingDay: quote['07. latest trading day']
    };

    return res.json(formattedData);
  } catch (error) {
    console.error('Error fetching stock quote:', error);
    res.status(500).json({ error: 'Failed to fetch stock quote' });
  }
});

// Get company overview
app.get('/api/stocks/overview/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    const cachedOverview = await getFromCache(`stock:overview:${symbol}`);

    if (cachedOverview) {
      console.log(`Serving cached overview for ${symbol}`);
      return res.json(cachedOverview);
    }

    const response = await axios.get(`https://www.alphavantage.co/query`, {
      params: {
        function: 'OVERVIEW',
        symbol,
        apikey: ALPHA_VANTAGE_API_KEY
      }
    });
    
    if (!response.data || Object.keys(response.data).length === 0 || response.data.Note) {
      return res.status(404).json({ error: 'Company information not found or API limit reached' });
    }
    const overviewData = {
      Symbol: symbol,
      AssetType: response.data.AssetType,
      Name: response.data.Name,
      Description: response.data.Description,
      Exchange: response.data.Exchange,
      Currency: response.data.Currency,
      Country: response.data.Country,
      Sector: response.data.Sector,
      Industry: response.data.Industry,
      MarketCapitalization: response.data.MarketCapitalization,
      EBITDA: response.data.EBITDA,
      PERatio: response.data.PERatio,
      PEGRatio: response.data.PEGRatio,
      DividendYield: response.data.DividendYield,
      EPS: response.data.EPS,
      RevenuePerShareTTM: response.data.RevenuePerShareTTM,
      ProfitMargin: response.data.ProfitMargin,
      OperatingMarginTTM: response.data.OperatingMarginTTM,
      ReturnOnAssetsTTM: response.data.ReturnOnAssetsTTM,
      ReturnOnEquityTTM: response.data.ReturnOnEquityTTM,
      RevenueTTM: response.data.RevenueTTM,
      GrossProfitTTM: response.data.GrossProfitTTM,
      DilutedEPSTTM: response.data.DilutedEPSTTM,
      QuarterlyEarningsGrowthYOY: response.data.QuarterlyEarningsGrowthYOY,
      QuarterlyRevenueGrowthYOY: response.data.QuarterlyRevenueGrowthYOY,
      AnalystTargetPrice: response.data.AnalystTargetPrice,
      TrailingPE: response.data.TrailingPE,
      ForwardPE: response.data.ForwardPE,
      PriceToSalesRatioTTM: response.data.PriceToSalesRatioTTM,
      PriceToBookRatio: response.data.PriceToBookRatio,
      EVToRevenue: response.data.EVToRevenue,
      EVToEBITDA: response.data.EVToEBITDA,
      Beta: response.data.Beta,
      '52WeekHigh': response.data['52WeekHigh'],
      '52WeekLow': response.data['52WeekLow'],
      '50DayMovingAverage': response.data['50DayMovingAverage'],
      '200DayMovingAverage': response.data['200DayMovingAverage'],
      SharesOutstanding: response.data.SharesOutstanding,
      DividendDate: response.data.DividendDate,
      ExDividendDate: response.data.ExDividendDate
    };

    // Cache company overview for 24 hours since it's static data
    await setCache(`stock:overview:${symbol}`, overviewData, 86400);
    return res.json(overviewData);
  } catch (error) {
    console.error('Error fetching company overview:', error);
    res.status(500).json({ error: 'Failed to fetch company overview' });
  }
});

// Get stock price history for charts
app.get('/api/stocks/time-series/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    const { interval = 'daily' } = req.query;

    const cachedTimeSeries = await getFromCache(`stock:time-series:${symbol}:${interval}`);
    if (cachedTimeSeries) {
      console.log(`Serving cached time series for ${symbol} with interval ${interval}`);
      return res.json(cachedTimeSeries);
    }

    // Map frontend interval to Alpha Vantage function
    let timeFunction;
    switch (interval) {
      case '1D':
        timeFunction = 'TIME_SERIES_INTRADAY';
        break;
      case '1W':
      case '1M':
        timeFunction = 'TIME_SERIES_DAILY';
        break;
      case '3M':
      case '6M':
      case 'YTD':
      case '1Y':
        timeFunction = 'TIME_SERIES_WEEKLY';
        break;
      case '5Y':
      case 'MAX':
        timeFunction = 'TIME_SERIES_MONTHLY';
        break;
      default:
        timeFunction = 'TIME_SERIES_DAILY';
    }
    
    // Additional params for intraday
    const params = {
      function: timeFunction,
      symbol,
      apikey: ALPHA_VANTAGE_API_KEY,
      outputsize: 'full'
    };
    
    // Add interval param if using intraday
    if (timeFunction === 'TIME_SERIES_INTRADAY') {
      params.interval = '5min';
    }
    
    const response = await axios.get(`https://www.alphavantage.co/query`, { params });
    
    // Check if we hit rate limit or got empty response
    if ((response.data.Note && response.data.Note.includes('frequency limit')) || 
        (response.data.Information && response.data.Information.includes('rate limit')) ||
        response.data['Error Message'] ||
        Object.keys(response.data).length === 0) {
      console.log('Alpha Vantage API rate limit reached for time series, using dummy data');
      
      // Generate dummy time series data
      const dummyTimeSeries = generateDummyTimeSeries(symbol, interval);
      
      // Cache dummy data for 5 minutes
      await setCache(`stock:time-series:${symbol}:${interval}`, dummyTimeSeries, 300);
      
      return res.json(dummyTimeSeries);
    }
    
    // Parse the time series data
    let timeSeriesKey;
    if (timeFunction === 'TIME_SERIES_INTRADAY') {
      timeSeriesKey = `Time Series (5min)`;
    } else if (timeFunction === 'TIME_SERIES_DAILY') {
      timeSeriesKey = 'Time Series (Daily)';
    } else if (timeFunction === 'TIME_SERIES_WEEKLY') {
      timeSeriesKey = 'Weekly Time Series';
    } else {
      timeSeriesKey = 'Monthly Time Series';
    }
    
    const timeSeries = response.data[timeSeriesKey];
    if (!timeSeries) {
      return res.status(404).json({ error: 'Time series data not found' });
    }
    
    // Transform data for our charting needs
    const chartData = Object.entries(timeSeries).map(([date, values]) => {
      return {
        name: date,
        value: parseFloat(values['4. close'])
      };
    });
    
    // Reverse so dates are in ascending order
    chartData.reverse();
    
    // Limit the data points based on the requested interval
    let limitedData;
    switch (interval) {
      case '1D':
        limitedData = chartData.slice(-24); // Last 24 5-min intervals
        break;
      case '1W':
        limitedData = chartData.slice(-7); // Last 7 days
        break;
      case '1M':
        limitedData = chartData.slice(-30); // Last 30 days
        break;
      case '3M':
        limitedData = chartData.slice(-90); // Last 90 days
        break;
      case '6M':
        limitedData = chartData.slice(-180); // Last 180 days
        break;
      case 'YTD':
        const currentYear = new Date().getFullYear();
        const startOfYear = new Date(currentYear, 0, 1); // Jan 1 of current year
        limitedData = chartData.filter(item => new Date(item.name) >= startOfYear);
        break;
      case '1Y':
        limitedData = chartData.slice(-252); // Approx trading days in a year
        break;
      case '5Y':
      case 'MAX':
        limitedData = chartData; // All available data
        break;
      default:
        limitedData = chartData.slice(-30); // Default to 1 month
    }

    await setCache(`stock:time-series:${symbol}:${interval}`, limitedData);
    return res.json(limitedData);
  } catch (error) {
    console.error('Error fetching time series data:', error);
    res.status(500).json({ error: 'Failed to fetch stock price history' });
  }
});

// Get market indices - real-time data, no caching needed
app.get('/api/market/indices', async (req, res) => {
  try {
    // For indices like S&P 500, Dow, Nasdaq, etc.
    const indices = [
      { symbol: '^GSPC', name: 'S&P 500' },
      { symbol: '^DJI', name: 'Dow 30' },
      { symbol: '^IXIC', name: 'Nasdaq' },
      { symbol: '^RUT', name: 'Russell 2000' },
      { symbol: '^VIX', name: 'VIX' },
      { symbol: '^NYA', name: 'NYSE' },
      { symbol: 'GC=F', name: 'Gold' },  // Gold futures
      { symbol: 'CL=F', name: 'Oil' },   // Crude oil futures
      { symbol: '^TNX', name: '10-Yr Bond' },
      { symbol: 'EURUSD=X', name: 'EUR/USD' }
    ];
    
    const results = [];
    
    // Fetch indices one by one with delay to avoid hitting rate limits
    for (const index of indices) {
      try {
        const response = await axios.get(`https://www.alphavantage.co/query`, {
          params: {
            function: 'GLOBAL_QUOTE',
            symbol: index.symbol,
            apikey: ALPHA_VANTAGE_API_KEY
          }
        });
        
        // Check if we hit rate limit or got empty response
        if ((response.data.Information && response.data.Information.includes('rate limit')) || 
            Object.keys(response.data).length === 0) {
          console.log('Alpha Vantage API rate limit reached or empty response, using dummy data');
          // Use dummy data for indices
          const dummyIndices = [
            { name: 'S&P 500', value: '4,567.89', change: '+12.34', changePercent: '+0.27%' },
            { name: 'Dow 30', value: '35,123.45', change: '+89.67', changePercent: '+0.26%' },
            { name: 'Nasdaq', value: '14,234.56', change: '+45.78', changePercent: '+0.32%' },
            { name: 'Russell 2000', value: '1,890.12', change: '-5.43', changePercent: '-0.29%' },
            { name: 'VIX', value: '18.45', change: '-0.67', changePercent: '-3.51%' }
          ];
          return res.json(dummyIndices);
        }
        
        const quote = response.data['Global Quote'];
        
        if (quote && quote['05. price']) {
          results.push({
            name: index.name,
            value: parseFloat(quote['05. price']).toLocaleString(),
            change: quote['09. change'],
            changePercent: quote['10. change percent']
          });
        }
        
        // Add delay to avoid hitting rate limits
        await delay(500);
      } catch (error) {
        console.error(`Error fetching index ${index.symbol}:`, error);
      }
    }

    return res.json(results);
  } catch (error) {
    console.error('Error fetching market indices:', error);
    res.status(500).json({ error: 'Failed to fetch market indices' });
  }
});

// Get top gainers/losers for trending stocks - real-time data, no caching needed
app.get('/api/stocks/trending', async (req, res) => {
  try {
    // Since Alpha Vantage doesn't directly provide trending stocks,
    // we can simulate it by getting data for popular stocks
    const popularStocks = [
      'AAPL', 'MSFT', 'AMZN', 'GOOGL', 'META', 
      'TSLA', 'NVDA', 'BRK-B', 'JPM', 'V', 
      'WMT', 'PG', 'JNJ', 'MA', 'UNH'
    ];
    
    const results = [];
    
    // Fetch data for each stock with delay to avoid rate limits
    for (const symbol of popularStocks) {
      try {
        const response = await axios.get(`https://www.alphavantage.co/query`, {
          params: {
            function: 'GLOBAL_QUOTE',
            symbol,
            apikey: ALPHA_VANTAGE_API_KEY
          }
        });
        
        // Check if we hit rate limit or got empty response
        if ((response.data.Information && response.data.Information.includes('rate limit')) || 
            Object.keys(response.data).length === 0) {
          console.log('Alpha Vantage API rate limit reached for trending stocks, using dummy data');
          
          // Use dummy data for trending stocks
          const dummyTrendingStocks = [
            { symbol: 'AAPL', name: 'Apple Inc', price: 202.38, change: -5.19, changePercent: -2.50 },
            { symbol: 'MSFT', name: 'Microsoft Corporation', price: 524.11, change: -9.39, changePercent: -1.76 },
            { symbol: 'AMZN', name: 'Amazon.com Inc', price: 214.75, change: -19.36, changePercent: -8.27 },
            { symbol: 'GOOGL', name: 'Alphabet Inc Class A', price: 189.13, change: -2.77, changePercent: -1.44 },
            { symbol: 'META', name: 'Meta Platforms Inc.', price: 750.01, change: -23.43, changePercent: -3.03 },
            { symbol: 'TSLA', name: 'Tesla Inc', price: 302.63, change: -5.64, changePercent: -1.83 },
            { symbol: 'NVDA', name: 'NVIDIA Corporation', price: 173.72, change: -4.15, changePercent: -2.33 },
            { symbol: 'BRK-B', name: 'Berkshire Hathaway Inc', price: 472.84, change: 0.96, changePercent: 0.20 },
            { symbol: 'JPM', name: 'JPMorgan Chase & Co', price: 289.37, change: -6.87, changePercent: -2.32 },
            { symbol: 'V', name: 'Visa Inc. Class A', price: 339.35, change: -6.12, changePercent: -1.77 },
            { symbol: 'WMT', name: 'Walmart Inc', price: 98.49, change: 0.51, changePercent: 0.52 },
            { symbol: 'PG', name: 'Procter & Gamble Company', price: 150.65, change: 0.18, changePercent: 0.12 },
            { symbol: 'JNJ', name: 'Johnson & Johnson', price: 167.33, change: 2.59, changePercent: 1.57 },
            { symbol: 'MA', name: 'Mastercard Inc', price: 456.78, change: -3.45, changePercent: -0.75 },
            { symbol: 'UNH', name: 'UnitedHealth Group Inc', price: 523.45, change: 4.32, changePercent: 0.83 }
          ];
          
          // Sort by percent change (absolute value) to get trending stocks
          dummyTrendingStocks.sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent));
          
          return res.json(dummyTrendingStocks);
        }
        
        const quote = response.data['Global Quote'];
        
        if (quote && quote['05. price']) {
          // Use symbol as name to avoid additional API call
          const name = symbol;
          
          results.push({
            symbol,
            name,
            price: parseFloat(quote['05. price']),
            change: parseFloat(quote['09. change']),
            changePercent: parseFloat(quote['10. change percent'].replace('%', ''))
          });
        }
        
        // Add delay to avoid hitting rate limits
        await delay(500);
      } catch (error) {
        console.error(`Error fetching data for ${symbol}:`, error);
      }
    }
    
    // Sort by percent change (absolute value) to get trending stocks
    results.sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent));

    return res.json(results);
  } catch (error) {
    console.error('Error fetching trending stocks:', error);
    res.status(500).json({ error: 'Failed to fetch trending stocks' });
  }
});

// Search for stocks - cache results to reduce API calls
app.get('/api/stocks/search', async (req, res) => {
  try {
    const { keywords } = req.query;

    if (!keywords) {
      return res.status(400).json({ error: 'Keywords parameter is required' });
    }

    const cachedSearchResults = await getFromCache(`stocks:search:${keywords}`);
    if (cachedSearchResults) {
      console.log(`Serving cached search results for ${keywords}`);
      return res.json(cachedSearchResults);
    }

    const response = await axios.get(`https://www.alphavantage.co/query`, {
      params: {
        function: 'SYMBOL_SEARCH',
        keywords,
        apikey: ALPHA_VANTAGE_API_KEY
      }
    });
    
    // Check if we hit rate limit or got empty response
    if ((response.data.Note && response.data.Note.includes('frequency limit')) ||
        (response.data.Information && response.data.Information.includes('rate limit')) ||
        response.data['Error Message'] ||
        Object.keys(response.data).length === 0) {
      console.log('Alpha Vantage API rate limit reached for search, using dummy data');
      
      // Use dummy search results
      const dummySearchResults = generateDummySearchResults(keywords);
      
      // Cache dummy results for 1 hour
      await setCache(`stocks:search:${keywords}`, dummySearchResults, 3600);
      return res.json(dummySearchResults);
    }
    
    const matches = response.data.bestMatches || [];
    
    // Transform data to match our frontend format
    const results = matches.map(match => ({
      symbol: match['1. symbol'],
      name: match['2. name'],
      type: match['3. type'],
      region: match['4. region'],
      currency: match['8. currency']
    }));

    // Cache search results for 1 hour since stock symbols don't change frequently
    await setCache(`stocks:search:${keywords}`, results, 3600);
    return res.json(results);
  } catch (error) {
    console.error('Error searching stocks:', error);
    res.status(500).json({ error: 'Failed to search stocks' });
  }
});

// REST API fallback for news (if WebSocket is not available)
app.get('/api/news', async (req, res) => {
  try {
    const { limit = 20 } = req.query;
    
    // If we have a Finnhub API key, fetch latest news
    if (FINNHUB_API_KEY) {
      try {
        const response = await axios.get('https://finnhub.io/api/v1/news', {
          params: {
            category: 'general',
            token: FINNHUB_API_KEY
          }
        });
        
        if (response.data && Array.isArray(response.data)) {
          // Process and return the news
          const newsItems = response.data.map(newsData => ({
            id: `finnhub-${newsData.id || Date.now()}`,
            title: newsData.headline,
            time: new Date(newsData.datetime * 1000).toLocaleString(),
            content: newsData.summary,
            url: newsData.url,
            source: newsData.source,
            timeAgo: getTimeAgo(newsData.datetime * 1000),
            sentiment: determineSentiment(newsData.headline + ' ' + newsData.summary),
            relatedSymbols: newsData.related ? newsData.related.split(',') : []
          }));
          
          return res.json({
            news: newsItems.slice(0, parseInt(limit)),
            _meta: {
              status: 'success',
              source: 'finnhub-api'
            }
          });
        }
      } catch (error) {
        console.error('Error fetching news from Finnhub API:', error);
        // Fall through to return cached news
      }
    }
    
    // Return news from our in-memory cache (WebSocket data)
    res.json({
      news: newsCache.general.slice(0, parseInt(limit)),
      _meta: {
        status: 'success',
        source: 'websocket-cache',
        hasWebSocket: true,
        wsConnections: {
          finnhub: finnhubWS !== null
        }
      }
    });
  } catch (error) {
    console.error('Error fetching news:', error);
    res.status(500).json({ 
      error: 'Failed to fetch news',
      news: DUMMY_NEWS.slice(0, parseInt(req.query.limit) || 10) // Fallback to dummy data
    });
  }
});

// REST API fallback for company-specific news
app.get('/api/news/stock/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    const limit = parseInt(req.query.limit) || 20;


    
    // If we have a Finnhub API key, fetch company news
    if (FINNHUB_API_KEY) {
      try {
        const today = new Date();
        const oneMonthAgo = new Date();
        oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
        
        const response = await axios.get('https://finnhub.io/api/v1/company-news', {
          params: {
            symbol: symbol,
            from: oneMonthAgo.toISOString().split('T')[0],
            to: today.toISOString().split('T')[0],
            token: FINNHUB_API_KEY
          }
        });
        
        if (response.data && Array.isArray(response.data) && response.data.length > 0) {
          // Process and return the company news
          const newsItems = response.data.map(newsData => ({
            id: `finnhub-${newsData.id || Date.now()}`,
            title: newsData.headline,
            time: new Date(newsData.datetime * 1000).toLocaleString(),
            content: newsData.summary,
            url: newsData.url,
            source: newsData.source,
            timeAgo: getTimeAgo(newsData.datetime * 1000),
            sentiment: determineSentiment(newsData.headline + ' ' + newsData.summary),
            relatedSymbols: [symbol, ...(newsData.related ? newsData.related.split(',') : [])]
          }));
          
          return res.json({
            news: newsItems.slice(0, limit),
            _meta: {
              status: 'success',
              source: 'finnhub-api'
            }
          });
        }
      } catch (error) {
        console.error(`Error fetching news for ${symbol} from Finnhub API:`, error);
        // Fall through to return cached news
      }
    }
    
    // Get company-specific news from our in-memory cache (WebSocket data)
    const symbolNews = newsCache.symbols[symbol] || [];
    
    // If we don't have any news for this symbol, filter the general news
    if (symbolNews.length === 0) {
      const companyName = DUMMY_COMPANY_OVERVIEW.Name.split(' ')[0]; // Use first part of company name
      const filteredNews = newsCache.general.filter(news => 
        news.title.includes(symbol) || 
        news.title.includes(companyName) || 
        news.content.includes(symbol) || 
        news.content.includes(companyName) ||
        (news.relatedSymbols && news.relatedSymbols.includes(symbol))
      );
      
      res.json({
        news: filteredNews.slice(0, limit),
        _meta: {
          status: 'success',
          source: 'filtered-websocket-cache',
          hasWebSocket: true
        }
      });
    } else {
      res.json({
        news: symbolNews.slice(0, limit),
        _meta: {
          status: 'success',
          source: 'websocket-symbol-cache',
          hasWebSocket: true
        }
      });
    }
  } catch (error) {
    console.error(`Error fetching news for ${req.params.symbol}:`, error);
    
    // Return dummy company-specific news as fallback
    const { symbol } = req.params;
    const limit = parseInt(req.query.limit) || 10;
    
    // Filter dummy news based on symbol
    let companyNews = DUMMY_NEWS.filter(news => 
      news.relatedSymbols && news.relatedSymbols.includes(symbol)
    );
    
    // If not enough news found, add more with modified titles
    if (companyNews.length < limit) {
      const additionalNews = DUMMY_NEWS
        .filter(news => !news.relatedSymbols || !news.relatedSymbols.includes(symbol))
        .slice(0, limit - companyNews.length)
        .map(news => ({
          ...news,
          title: news.title.includes(DUMMY_COMPANY_OVERVIEW.Name) ? 
            news.title : 
            news.title.replace('Announces', `(${symbol}) Announces`),
          relatedSymbols: [...(news.relatedSymbols || []), symbol]
        }));
      
      companyNews = [...companyNews, ...additionalNews];
    }
    
    res.json({
      news: companyNews.slice(0, limit),
      _meta: {
        status: 'fallback',
        source: 'dummy-data'
      }
    });
  }
});

// Financial insights endpoint using OpenAI
app.get('/api/stocks/insights/:symbol', async (req, res) => {
  try {
    const { symbol } = req.params;
    
    // Get current stock data first
    const cachedQuote = await getFromCache(`stock:quote:${symbol}`);
    let stockData;
    
    if (cachedQuote) {
      stockData = cachedQuote;
    } else {
      // Fetch fresh data if not cached
      const response = await axios.get(`https://www.alphavantage.co/query`, {
        params: {
          function: 'GLOBAL_QUOTE',
          symbol,
          apikey: ALPHA_VANTAGE_API_KEY
        }
      });
      
      // Check if we hit rate limit or got empty response
      if ((response.data.Information && response.data.Information.includes('rate limit')) || 
          (response.data.Note && response.data.Note.includes('frequency limit')) ||
          response.data['Error Message'] ||
          Object.keys(response.data).length === 0) {
        console.log('Alpha Vantage API rate limit reached for stock insights, using dummy data');
        
        // Use dummy stock data
        const dummyStockData = {
          symbol,
          price: 150 + Math.random() * 100,
          change: (Math.random() - 0.5) * 10,
          changePercent: (Math.random() - 0.5) * 5
        };
        
        stockData = dummyStockData;
      } else {
        const quote = response.data['Global Quote'];
        if (!quote || Object.keys(quote).length === 0) {
          return res.status(404).json({ error: 'Stock not found or API limit reached' });
        }
        
        stockData = {
          symbol,
          price: parseFloat(quote['05. price']),
          change: parseFloat(quote['09. change']),
          changePercent: parseFloat(quote['10. change percent'].replace('%', ''))
        };
      }
    }
    
    // Get AI insights
    let insights = await getFinancialInsights(
      stockData.symbol,
      stockData.price,
      stockData.change,
      stockData.changePercent
    );
    
    // Fallback to dummy insights if AI fails
    if (!insights) {
      console.log('OpenAI failed, using dummy insights');
      insights = generateDummyStockInsights(stockData.symbol, stockData.price, stockData.change, stockData.changePercent);
    }
    
    const result = {
      symbol: stockData.symbol,
      price: stockData.price,
      change: stockData.change,
      changePercent: stockData.changePercent,
      insights: insights,
      timestamp: new Date().toISOString()
    };
    
    // Cache insights for 10 minutes
    await setCache(`stock:insights:${symbol}`, result, 600);
    
    res.json(result);
  } catch (error) {
    console.error('Error generating financial insights:', error);
    res.status(500).json({ error: 'Failed to generate financial insights' });
  }
});

// Market analysis endpoint
app.get('/api/market/analysis', async (req, res) => {
  try {
    const cachedAnalysis = await getFromCache('market:analysis');
    if (cachedAnalysis) {
      console.log('Serving cached market analysis');
      return res.json(cachedAnalysis);
    }
    
    // Get market indices for analysis
    const indicesResponse = await axios.get(`https://www.alphavantage.co/query`, {
      params: {
        function: 'GLOBAL_QUOTE',
        symbol: '^GSPC', // S&P 500
        apikey: ALPHA_VANTAGE_API_KEY
      }
    });
    
    // Check if we hit rate limit or got empty response
    if ((indicesResponse.data.Information && indicesResponse.data.Information.includes('rate limit')) || 
        Object.keys(indicesResponse.data).length === 0) {
      console.log('Alpha Vantage API rate limit reached or empty response, using dummy market analysis');
      
      const dummyAnalysis = {
        marketData: {
          sp500: {
            price: 4567.89,
            change: 12.34,
            changePercent: 0.27
          }
        },
        analysis: `Market Analysis (Dummy Data):
        
        Overall market sentiment: The S&P 500 is showing positive momentum with a 0.27% gain, indicating cautious optimism among investors.
        
        Key market drivers:
        • Strong corporate earnings reports from major tech companies
        • Federal Reserve's dovish stance on interest rates
        • Positive economic data showing steady growth
        
        Sector rotation trends: Technology and healthcare sectors are leading gains while defensive sectors show mixed performance.
        
        Risk factors to watch:
        • Geopolitical tensions in key regions
        • Inflation data releases this week
        • Earnings season volatility`,
        timestamp: new Date().toISOString()
      };
      
      // Cache analysis for 15 minutes
      await setCache('market:analysis', dummyAnalysis, 900);
      
      return res.json(dummyAnalysis);
    }
    
    const sp500Quote = indicesResponse.data['Global Quote'];
    
    // Debug: Log the response structure
    console.log('Alpha Vantage API Response:', JSON.stringify(indicesResponse.data, null, 2));
    
    // Check if we have valid data
    if (!sp500Quote || !sp500Quote['05. price']) {
      console.error('Invalid market data structure:', sp500Quote);
      throw new Error('Invalid market data received from Alpha Vantage API');
    }
    
    let marketData = {
      sp500: {
        price: parseFloat(sp500Quote['05. price']),
        change: parseFloat(sp500Quote['09. change']),
        changePercent: parseFloat(sp500Quote['10. change percent'].replace('%', ''))
      }
    };
    
    // Generate market analysis using OpenAI
    const prompt = `Analyze the current market conditions based on S&P 500 data:
    Price: $${marketData.sp500.price}
    Change: ${marketData.sp500.change >= 0 ? '+' : ''}${marketData.sp500.change} (${marketData.sp500.changePercent >= 0 ? '+' : ''}${marketData.sp500.changePercent}%)
    
    Provide a brief market analysis including:
    1. Overall market sentiment (1 sentence)
    2. Key market drivers (2-3 bullet points)
    3. Sector rotation trends (1 sentence)
    4. Risk factors to watch (2-3 bullet points)
    
    Keep the response concise and professional.`;
    
    const completion = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [
        {
          role: "system",
          content: "You are a market analyst providing concise, professional analysis of market conditions."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      max_tokens: 250,
      temperature: 0.3
    });
    
    const analysis = {
      marketData,
      analysis: completion.choices[0].message.content,
      timestamp: new Date().toISOString()
    };
    
    // Cache analysis for 15 minutes
    await setCache('market:analysis', analysis, 900);
    
    res.json(analysis);
  } catch (error) {
    console.error('Error generating market analysis:', error);
    
    // Log the actual API response for debugging
    if (error.response) {
      console.error('API Response:', error.response.data);
    }
    
    res.status(500).json({ 
      error: 'Failed to generate market analysis',
      details: error.message 
    });
  }
});

// WebSocket health check endpoint
app.get('/api/websocket/status', (req, res) => {
  // Count active client connections
  const activeClients = clients.size;
  
  // Calculate how long WebSocket connections have been established
  const statusInfo = {
    clients: {
      active: activeClients,
      subscriptions: Array.from(clients.values()).reduce((acc, client) => {
        return acc + client.subscribedSymbols.size + (client.subscribedToGeneral ? 1 : 0);
      }, 0)
    },
    providers: {
      finnhub: finnhubWS ? 'connected' : 'disconnected'
    },
    newsCache: {
      general: newsCache.general.length,
      symbols: Object.keys(newsCache.symbols).length,
      totalItems: newsCache.general.length + 
        Object.values(newsCache.symbols).reduce((acc, news) => acc + news.length, 0)
    },
    cache: {
      type: 'in-memory',
      entries: memoryCache.size,
      status: 'active'
    },
    time: new Date().toISOString()
  };
  
  res.json(statusInfo);
});

// Basic health check endpoint
app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', time: new Date().toISOString() });
});

// Initialize news connections and cache
async function initializeNews() {
  try {
    // Fetch initial news from Finnhub REST API
    await fetchInitialNewsFromFinnhub();
    
    // Connect to Finnhub WebSocket for real-time updates
    connectToFinnhubWebSocket();
    
    // If no Finnhub connection is made after 5 seconds, start the simulator
    setTimeout(() => {
      if (!finnhubWS) {
        startNewsSimulator();
      }
    }, 5000);
  } catch (error) {
    console.error('Error initializing news:', error);
    startNewsSimulator();
  }
}

// Start the server
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  initializeNews();
});

module.exports = { app, server }; // For testing