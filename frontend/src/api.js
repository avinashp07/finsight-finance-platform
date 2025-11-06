// api.js
import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5001/api';

// Create axios instance with base URL
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add response interceptor for error handling
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // Log errors, could add more sophisticated error handling here
    console.error('API Error:', error);
    
    // Return standardized error object
    return Promise.reject({
      message: error.response?.data?.error || 'An unknown error occurred',
      status: error.response?.status,
      originalError: error
    });
  }
);

const api = {
  // Stock quotes
  getStockQuote: async (symbol) => {
    try {
      const response = await apiClient.get(`/stocks/quote/${symbol}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching stock quote:', error);
      throw error;
    }
  },
  
  // Company overview
  getCompanyOverview: async (symbol) => {
    try {
      const response = await apiClient.get(`/stocks/overview/${symbol}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching company overview:', error);
      throw error;
    }
  },
  
  // Stock price history for charts
  getStockTimeSeries: async (symbol, interval = '1M') => {
    try {
      const response = await apiClient.get(`/stocks/time-series/${symbol}`, {
        params: { interval }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching stock time series:', error);
      throw error;
    }
  },
  
  // Market indices
  getMarketIndices: async () => {
    try {
      const response = await apiClient.get(`/market/indices`);
      return response.data;
    } catch (error) {
      console.error('Error fetching market indices:', error);
      throw error;
    }
  },
  
  // Trending stocks
  getTrendingStocks: async () => {
    try {
      const response = await apiClient.get(`/stocks/trending`);
      return response.data;
    } catch (error) {
      console.error('Error fetching trending stocks:', error);
      throw error;
    }
  },
  
  // Search stocks
  searchStocks: async (keywords) => {
    try {
      const response = await apiClient.get(`/stocks/search`, {
        params: { keywords }
      });
      return response.data;
    } catch (error) {
      console.error('Error searching stocks:', error);
      throw error;
    }
  },
  
  // Get market news
  getNews: async (limit = 10) => {
    try {
      const response = await apiClient.get(`/news`, {
        params: { limit }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching news:', error);
      throw error;
    }
  },
  
  // Get company-specific news
  getCompanyNews: async (symbol) => {
    try {
      const response = await apiClient.get(`/news/stock/${symbol}`);
      return response.data;
    } catch (error) {
      console.error(`Error fetching news for ${symbol}:`, error);
      throw error;
    }
  },
  
  // Get financial insights for a stock (AI-powered)
  getStockInsights: async (symbol) => {
    try {
      const response = await apiClient.get(`/stocks/insights/${symbol}`);
      return response.data;
    } catch (error) {
      console.error(`Error fetching insights for ${symbol}:`, error);
      throw error;
    }
  },
  
  // Get market analysis (AI-powered)
  getMarketAnalysis: async () => {
    try {
      const response = await apiClient.get(`/market/analysis`);
      return response.data;
    } catch (error) {
      console.error('Error fetching market analysis:', error);
      throw error;
    }
  },
  
  // Health check for the API
  checkHealth: async () => {
    try {
      const response = await apiClient.get(`/health`);
      return response.data;
    } catch (error) {
      console.error('API health check failed:', error);
      throw error;
    }
  }
};

export default api;