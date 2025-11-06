# FinSight - Full-Stack Finance Platform

A comprehensive financial analytics platform featuring real-time market data, AI-powered insights, and bidirectional WebSocket architecture for live stock quotes and financial news.

## 🚀 Features

### Real-Time Market Data
- **Live Stock Quotes**: Real-time stock prices and market data via Alpha Vantage API
- **Market Indices**: S&P 500, Dow 30, Nasdaq, Russell 2000, VIX, and more
- **Trending Stocks**: Dynamic list of top-performing stocks
- **Interactive Charts**: Multi-timeframe stock price charts (1D, 1W, 1M, 3M, 6M, YTD, 1Y, 5Y, MAX)

### AI-Powered Financial Insights
- **OpenAI Integration**: Intelligent stock analysis and market predictions using GPT-3.5
- **Natural Language Explanations**: AI-generated insights explaining market movements
- **Predictive Analysis**: Technical analysis and sentiment analysis for stocks
- **Market Analysis**: Real-time market sentiment and trend analysis

### WebSocket Architecture
- **Bidirectional Communication**: Real-time updates with significantly less overhead than REST polling
- **Live Financial News**: WebSocket connection to Finnhub for instant news updates
- **Symbol-Specific Subscriptions**: Subscribe to news for specific stocks
- **Connection Management**: Automatic reconnection and health monitoring

### In-Memory Caching
- **AI Insights Caching**: Cache AI-generated insights to reduce OpenAI API costs
- **Company Overview Caching**: Static company data cached for 24 hours
- **Search Results Caching**: Stock search results cached for 1 hour
- **Performance Optimization**: Intelligent caching reduces external API usage

### Modern UI/UX
- **Responsive Design**: Mobile-first design with Tailwind CSS
- **Real-Time Updates**: Live data updates without page refresh
- **Interactive Components**: Hover effects, loading states, and smooth transitions
- **Professional Layout**: Clean, modern interface inspired by Yahoo Finance

## 🛠️ Tech Stack

### Frontend
- **React 18** with TypeScript
- **Tailwind CSS** for styling
- **Recharts** for interactive charts
- **Lucide React** for icons
- **WebSocket** for real-time data

### Backend
- **Node.js** with Express
- **WebSocket** (ws) for real-time communication
- **In-memory caching** for performance optimization
- **OpenAI API** for AI-powered insights
- **Alpha Vantage API** for market data
- **Finnhub API** for financial news

### Infrastructure
- **In-memory caching** for performance optimization
- **WebSocket** for real-time communication
- **REST APIs** for data fetching
- **Environment Variables** for configuration

## 📊 API Endpoints

### Stock Data
- `GET /api/stocks/quote/:symbol` - Get real-time stock quote
- `GET /api/stocks/overview/:symbol` - Get company overview
- `GET /api/stocks/time-series/:symbol` - Get historical price data
- `GET /api/stocks/trending` - Get trending stocks
- `GET /api/stocks/search` - Search for stocks
- `GET /api/stocks/insights/:symbol` - Get AI-powered financial insights

### Market Data
- `GET /api/market/indices` - Get market indices
- `GET /api/market/analysis` - Get AI-powered market analysis

### News & WebSocket
- `GET /api/news` - Get financial news
- `GET /api/news/stock/:symbol` - Get company-specific news
- `WebSocket /` - Real-time news and data updates

### System
- `GET /api/health` - Health check
- `GET /api/websocket/status` - WebSocket connection status

## 🚀 Getting Started

### Prerequisites
- Node.js (v16 or higher)
- Redis server
- API keys for:
  - Alpha Vantage API
  - Finnhub API
  - OpenAI API

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/finsight-finance-platform.git
   cd finsight-finance-platform
   ```

2. **Install dependencies**
   ```bash
   # Backend
   cd backend
   npm install
   
   # Frontend
   cd ../frontend
   npm install
   ```

3. **Environment Setup**
   
   Create `.env` files in both `backend/` and `frontend/` directories:

   **Backend (.env)**
   ```env
   PORT=5001
   ALPHA_VANTAGE_API_KEY=your_alpha_vantage_key
   FINNHUB_API_KEY=your_finnhub_key
   OPENAI_API_KEY=your_openai_key
   REDIS_URL=redis://localhost:6379
   ```

   **Frontend (.env)**
   ```env
   REACT_APP_API_URL=http://localhost:5001/api
   ```

4. **Start Redis**
   ```bash
   # macOS (with Homebrew)
   brew services start redis
   
   # Linux
   sudo systemctl start redis
   
   # Windows
   redis-server
   ```

5. **Run the application**
   ```bash
   # Backend (from backend directory)
   npm run dev
   
   # Frontend (from frontend directory)
   npm start
   ```

6. **Access the application**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:5001

## 🔧 Configuration

### API Keys
- **Alpha Vantage**: Get free API key from [Alpha Vantage](https://www.alphavantage.co/)
- **Finnhub**: Get free API key from [Finnhub](https://finnhub.io/)
- **OpenAI**: Get API key from [OpenAI](https://platform.openai.com/)

### Redis Configuration
- Default: `redis://localhost:6379`
- Can be configured via `REDIS_URL` environment variable
- Supports Redis Cloud and other Redis providers

## 📈 Features in Detail

### AI-Powered Insights
The platform uses OpenAI's GPT-3.5 to provide intelligent financial analysis:

1. **Stock Analysis**: Technical analysis, sentiment analysis, and price predictions
2. **Market Analysis**: Overall market sentiment and trend analysis
3. **Natural Language**: Easy-to-understand explanations of market movements
4. **Real-Time Updates**: Insights are generated based on current market data

### WebSocket Architecture
- **Efficient Communication**: Bidirectional WebSocket reduces API overhead
- **Real-Time News**: Instant financial news updates
- **Symbol Subscriptions**: Subscribe to specific stock news
- **Connection Management**: Automatic reconnection and health monitoring

### In-Memory Caching
- **AI Insights**: 10-minute TTL for AI-generated insights to reduce costs
- **Company Data**: 24-hour TTL for static company overview data
- **Search Results**: 1-hour TTL for stock search results
- **Performance**: Reduces API calls and improves response times

## 🎯 Project Goals Achieved

✅ **Full-Stack Finance Platform**: Complete React + Express application  
✅ **Real-Time Market Data**: Live stock quotes and market indices  
✅ **OpenAI Integration**: AI-powered financial insights and analysis using GPT-3.5  
✅ **Bidirectional WebSocket**: Efficient real-time communication  
✅ **In-Memory Caching**: Performance optimization and cost reduction  
✅ **Modern UI/UX**: Professional, responsive interface  
✅ **API Integration**: Alpha Vantage, Finnhub, OpenAI APIs  
✅ **TypeScript**: Type-safe development  
✅ **Real-Time News**: WebSocket-powered financial news  

## 🔮 Future Enhancements

- **Portfolio Management**: User accounts and portfolio tracking
- **Advanced Charting**: More technical indicators and drawing tools
- **Alerts & Notifications**: Price alerts and news notifications
- **Mobile App**: React Native mobile application
- **Advanced AI**: More sophisticated AI models for predictions
- **Social Features**: User comments and social trading
- **Backtesting**: Historical strategy testing
- **Options Trading**: Options chain and analysis

## 📝 License

MIT License - see LICENSE file for details

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

---

**FinSight** - Empowering investors with AI-driven financial insights and real-time market data.