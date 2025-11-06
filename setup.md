# FinSight Setup Guide

## Quick Start

### 1. Install Dependencies

```bash
# Backend
cd backend
npm install

# Frontend  
cd ../frontend
npm install
```

### 2. Configure Environment Variables

Create `.env` files in both directories:

**Backend (.env)**
```env
PORT=5001
ALPHA_VANTAGE_API_KEY=your_alpha_vantage_api_key_here
FINNHUB_API_KEY=your_finnhub_api_key_here
OPENAI_API_KEY=your_openai_api_key_here
```

**Frontend (.env)**
```env
REACT_APP_API_URL=http://localhost:5001/api
```

### 3. Get API Keys

#### Alpha Vantage API
1. Go to [Alpha Vantage](https://www.alphavantage.co/)
2. Sign up for a free account
3. Get your API key from the dashboard
4. Add to `ALPHA_VANTAGE_API_KEY` in backend `.env`

#### Finnhub API  
1. Go to [Finnhub](https://finnhub.io/)
2. Sign up for a free account
3. Get your API key from the dashboard
4. Add to `FINNHUB_API_KEY` in backend `.env`

#### OpenAI API
1. Go to [OpenAI Platform](https://platform.openai.com/)
2. Sign up and add billing information
3. Create an API key
4. Add to `OPENAI_API_KEY` in backend `.env`



### 5. Run the Application

```bash
# Terminal 1 - Backend
cd backend
npm run dev

# Terminal 2 - Frontend  
cd frontend
npm start
```

### 6. Access the Application

- Frontend: http://localhost:3000
- Backend API: http://localhost:5001

## Features Available

✅ **Real-time stock data** via Alpha Vantage API  
✅ **AI-powered insights** via OpenAI/Claude AI  
✅ **Live financial news** via Finnhub WebSocket  
✅ **In-memory caching** for performance  
✅ **Interactive charts** with multiple timeframes  
✅ **Market analysis** and sentiment tracking  

## Troubleshooting



### API Rate Limits
- Alpha Vantage: 5 requests/minute, 500/day (free tier)
- Finnhub: 60 requests/minute (free tier)
- OpenAI: Based on your billing plan

### WebSocket Issues
- Check browser console for connection errors
- Verify backend is running on port 5001
- Check CORS settings if accessing from different domain

## Support

If you encounter issues:
1. Check the browser console for errors
2. Check the backend terminal for server logs
3. Verify all API keys are correctly set
4. Ensure Redis is running and accessible 