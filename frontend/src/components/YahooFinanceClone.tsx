import React, { useState, useEffect, useContext } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Search, TrendingUp, Globe, Bell, Menu, X, ArrowLeft, User, Lock, Eye, EyeOff, Brain } from 'lucide-react';
import api from '../api';
import NewsFeed from './NewsFeed';
import FinancialInsights from './FinancialInsights';
import { NewsWebSocketContext } from '../App';

// Types
interface StockData {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  previousClose?: number;
  open?: number;
  high?: number;
  low?: number;
  volume?: number;
  latestTradingDay?: string;
}

interface MarketIndex {
  name: string;
  value: string;
  change: string;
  changePercent?: string;
}

interface NewsItem {
  id?: string;
  title: string;
  time: string;
  timeAgo?: string;
  content: string;
  url?: string;
  source?: string;
  sentiment?: string;
  relatedSymbols?: string[];
  isNew?: boolean;
}

interface CompanyOverview {
  Description?: string;
  CEO?: string;
  FullTimeEmployees?: string;
  Address?: string;
  Country?: string;
  IPODate?: string;
  RevenueTTM?: string;
  GrossProfitTTM?: string;
  EPS?: string;
  ProfitMargin?: string;
  QuarterlyEarningsGrowthYOY?: string;
  MarketCapitalization?: string;
  PERatio?: string;
  DividendYield?: string;
  '52WeekHigh'?: string;
  '52WeekLow'?: string;
  AnalystTargetPrice?: string;
}

interface ChartDataPoint {
  name: string;
  value: number;
}

interface LoadingState {
  stocks: boolean;
  indices: boolean;
  news: boolean;
  chart: boolean;
  overview: boolean;
  companyNews: boolean;
}

interface ErrorState {
  stocks: string | null;
  indices: string | null;
  news: string | null;
  chart: string | null;
  overview: string | null;
  companyNews: string | null;
}

interface LoginFormState {
  email: string;
  password: string;
  showPassword: boolean;
}

// Fallback mock data to use in case of API issues
const fallbackStockData: StockData[] = [
  { symbol: 'AAPL', name: 'Apple Inc.', price: 178.72, change: 2.15, changePercent: 1.22 },
  { symbol: 'MSFT', name: 'Microsoft Corporation', price: 402.56, change: -3.44, changePercent: -0.85 },
  { symbol: 'AMZN', name: 'Amazon.com, Inc.', price: 178.75, change: 1.25, changePercent: 0.70 },
  { symbol: 'GOOGL', name: 'Alphabet Inc.', price: 157.73, change: -0.58, changePercent: -0.37 },
  { symbol: 'META', name: 'Meta Platforms, Inc.', price: 451.04, change: 7.82, changePercent: 1.76 },
];

const fallbackMarketIndices: MarketIndex[] = [
  { name: 'S&P 500', value: '5,235.48', change: '+0.61%' },
  { name: 'Dow 30', value: '37,986.40', change: '+0.35%' },
  { name: 'Nasdaq', value: '18,532.26', change: '+0.98%' },
  { name: 'Russell 2000', value: '2,059.72', change: '+0.29%' },
];

const fallbackNewsItems: NewsItem[] = [
  { 
    id: 'fallback-1',
    title: 'Fed signals potential rate cuts in upcoming meeting', 
    time: '1h ago', 
    timeAgo: '1h ago', 
    content: 'Federal Reserve officials have indicated they may consider rate cuts in the coming months as inflation pressures ease. The decision would mark a significant shift in monetary policy.',
    source: 'Wall Street Journal',
    sentiment: 'Bullish'
  },
  { 
    id: 'fallback-2',
    title: 'Tesla unveils new energy storage solutions, stock rises', 
    time: '2h ago', 
    timeAgo: '2h ago', 
    content: 'Tesla announced a breakthrough in battery technology that could significantly increase energy density while reducing costs. The market responded positively with shares climbing.',
    source: 'Reuters',
    sentiment: 'Bullish',
    relatedSymbols: ['TSLA']
  },
  { 
    id: 'fallback-3',
    title: 'Tech earnings beat expectations, lifting market sentiment', 
    time: '3h ago', 
    timeAgo: '3h ago', 
    content: 'Major technology companies reported quarterly earnings above analyst estimates, driving a broader market rally as investors gain confidence in the sector\'s growth prospects.',
    source: 'CNBC',
    sentiment: 'Neutral'
  },
  { 
    id: 'fallback-4',
    title: 'Oil prices stabilize after Middle East tensions ease', 
    time: '4h ago', 
    timeAgo: '4h ago', 
    content: 'Crude oil prices have settled following diplomatic progress in the Middle East, alleviating concerns about supply disruptions that had recently driven price volatility.',
    source: 'Bloomberg',
    sentiment: 'Bearish',
    relatedSymbols: ['XOM', 'CVX', 'COP']
  },
];

// Helper function to generate mock chart data for indices
const generateIndexChartData = (index: MarketIndex, timeframe: string): ChartDataPoint[] => {
  if (!index) return [];
  
  // Parse the index value and remove commas
  const baseValue = parseFloat(index.value.replace(/,/g, ''));
  
  // Set up parameters based on timeframe
  let numPoints = 30;
  if (timeframe === '1D') numPoints = 24;
  else if (timeframe === '1W') numPoints = 7;
  else if (timeframe === '3M') numPoints = 90;
  else if (timeframe === '6M') numPoints = 180;
  else if (timeframe === '1Y') numPoints = 365;
  
  const now = new Date();
  const data: ChartDataPoint[] = [];
  
  // Create mock data points
  for (let i = 0; i < numPoints; i++) {
    const date = new Date(now);
    date.setDate(date.getDate() - (numPoints - i));
    
    // Add some volatility to the data
    const change = (Math.random() - 0.5) * baseValue * 0.02;
    const multiplier = index.change && parseFloat(index.change) < 0 ? -1 : 1;
    const value = baseValue - (multiplier * change * (numPoints - i) / numPoints);
    
    data.push({
      name: date.toISOString().split('T')[0],
      value: value
    });
  }
  
  return data;
};

const YahooFinanceClone: React.FC = () => {
  // State variables
  const newsWebSocket = useContext(NewsWebSocketContext);
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  const [selectedStock, setSelectedStock] = useState<StockData | null>(null);
  const [selectedTimeframe, setSelectedTimeframe] = useState<string>('1M');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<StockData[]>([]);
  const [showSearchResults, setShowSearchResults] = useState<boolean>(false);
  const [currentPage, setCurrentPage] = useState<string>('home');
  const [currentNewsItem, setCurrentNewsItem] = useState<NewsItem | null>(null);
  const [currentIndexItem, setCurrentIndexItem] = useState<MarketIndex | null>(null);
  const [loginForm, setLoginForm] = useState<LoginFormState>({
    email: '',
    password: '',
    showPassword: false
  });
  const [currentNavItem, setCurrentNavItem] = useState<string>('home');
  
  // Data states
  const [stocksData, setStocksData] = useState<StockData[]>([]);
  const [trendingStocks, setTrendingStocks] = useState<StockData[]>([]);
  const [marketIndices, setMarketIndices] = useState<MarketIndex[]>([]);
  const [newsItems, setNewsItems] = useState<NewsItem[]>([]);
  const [companyOverview, setCompanyOverview] = useState<CompanyOverview | null>(null);
  const [companyNews, setCompanyNews] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState<LoadingState>({
    stocks: false,
    indices: false,
    news: false,
    chart: false,
    overview: false,
    companyNews: false
  });
  const [error, setError] = useState<ErrorState>({
    stocks: null,
    indices: null,
    news: null,
    chart: null,
    overview: null,
    companyNews: null
  });
  
  const searchRef = React.useRef<HTMLDivElement>(null);
  
  // Initial data fetching
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        // Fetch trending stocks
        setLoading(prev => ({ ...prev, stocks: true }));
        const stocksResponse = await api.getTrendingStocks();
        setTrendingStocks(stocksResponse);
        setStocksData(stocksResponse);
        
        // Set the first stock as the selected stock
        if (stocksResponse.length > 0) {
          setSelectedStock(stocksResponse[0]);
        }
        
        setLoading(prev => ({ ...prev, stocks: false }));
      } catch (error) {
        console.error('Error fetching initial stocks data:', error);
        setError(prev => ({ ...prev, stocks: 'Failed to load stocks data. Using mock data instead.' }));
        setTrendingStocks(fallbackStockData);
        setStocksData(fallbackStockData);
        setSelectedStock(fallbackStockData[0]);
        setLoading(prev => ({ ...prev, stocks: false }));
      }
      
      try {
        // Fetch market indices
        setLoading(prev => ({ ...prev, indices: true }));
        const indicesResponse = await api.getMarketIndices();
        setMarketIndices(indicesResponse);
        setLoading(prev => ({ ...prev, indices: false }));
      } catch (error) {
        console.error('Error fetching market indices:', error);
        setError(prev => ({ ...prev, indices: 'Failed to load market indices. Using fallback data.' }));
        setMarketIndices(fallbackMarketIndices);
        setLoading(prev => ({ ...prev, indices: false }));
      }
      
      // News will be handled by the WebSocket service, but we'll initialize with fallback data
      // in case the WebSocket connection takes time to establish
      setNewsItems(fallbackNewsItems);
    };
    
    fetchInitialData();
  }, []);

  // When newsWebSocket.generalNews changes, update our newsItems state
  useEffect(() => {
    if (newsWebSocket && newsWebSocket.generalNews && newsWebSocket.generalNews.length > 0) {
      setNewsItems(newsWebSocket.generalNews);
      // Clear any news loading error if we have news data
      if (error.news) {
        setError(prev => ({ ...prev, news: null }));
      }
    }
  }, [newsWebSocket?.generalNews, error.news]);
  
  // Fetch chart data when selected stock or timeframe changes
  useEffect(() => {
    const fetchChartData = async () => {
      if (!selectedStock) return;
      
      try {
        setLoading(prev => ({ ...prev, chart: true }));
        const chartResponse = await api.getStockTimeSeries(
          selectedStock.symbol,
          selectedTimeframe
        );
        setChartData(chartResponse);
        setLoading(prev => ({ ...prev, chart: false }));
      } catch (error) {
        console.error('Error fetching chart data:', error);
        setError(prev => ({ ...prev, chart: 'Failed to load chart data.' }));
        setLoading(prev => ({ ...prev, chart: false }));
        
        // Generate fallback chart data if API call fails
        const fallbackData: ChartDataPoint[] = [];
        const basePrice = selectedStock.price;
        const now = new Date();
        
        // Create simple mock data based on timeframe
        let numPoints = 30;
        if (selectedTimeframe === '1D') numPoints = 24;
        else if (selectedTimeframe === '1W') numPoints = 7;
        else if (selectedTimeframe === '3M') numPoints = 90;
        else if (selectedTimeframe === '6M') numPoints = 180;
        else if (selectedTimeframe === '1Y') numPoints = 365;
        
        for (let i = 0; i < numPoints; i++) {
          const date = new Date(now);
          date.setDate(date.getDate() - (numPoints - i));
          
          // Create some price volatility 
          const change = (Math.random() - 0.5) * basePrice * 0.02;
          const price = basePrice + change * (i / numPoints);
          
          fallbackData.push({
            name: date.toISOString().split('T')[0],
            value: price
          });
        }
        
        setChartData(fallbackData);
      }
    };
    
    fetchChartData();
  }, [selectedStock, selectedTimeframe]);
  
  // Fetch company overview when selected stock changes
  useEffect(() => {
    const fetchCompanyOverview = async () => {
      if (!selectedStock || currentPage !== 'stock-detail') return;
      
      try {
        setLoading(prev => ({ ...prev, overview: true }));
        const overviewResponse = await api.getCompanyOverview(selectedStock.symbol);
        setCompanyOverview(overviewResponse);
        setLoading(prev => ({ ...prev, overview: false }));
      } catch (error) {
        console.error('Error fetching company overview:', error);
        setError(prev => ({ ...prev, overview: 'Failed to load company information.' }));
        setLoading(prev => ({ ...prev, overview: false }));
      }
    };
    
    fetchCompanyOverview();
  }, [selectedStock, currentPage]);
  
  // Subscribe to symbol news when selected stock changes
  useEffect(() => {
    if (selectedStock && newsWebSocket && currentPage === 'stock-detail') {
      newsWebSocket.subscribeToSymbol(selectedStock.symbol);
    }
  }, [selectedStock, newsWebSocket, currentPage]);

  // Update company news from WebSocket
  useEffect(() => {
    if (selectedStock && newsWebSocket?.symbolNews && newsWebSocket.symbolNews[selectedStock.symbol]) {
      setCompanyNews(newsWebSocket.symbolNews[selectedStock.symbol]);
      // Clear company news error if we have data from WebSocket
      if (error.companyNews) {
        setError(prev => ({ ...prev, companyNews: null }));
      }
    }
  }, [selectedStock, newsWebSocket?.symbolNews, error.companyNews]);
  
  // Handle search
  useEffect(() => {
    // Handle clicks outside of search results to close the dropdown
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowSearchResults(false);
      }
    };
    
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);
  
  // Handle search query changes with debounce
  useEffect(() => {
    if (searchQuery.trim() === '') {
      setSearchResults([]);
      setShowSearchResults(false);
      return;
    }
    
    const delayDebounceFn = setTimeout(async () => {
      try {
        const results = await api.searchStocks(searchQuery);
        setSearchResults(results);
        setShowSearchResults(true);
      } catch (error) {
        console.error('Error during search:', error);
        // Fallback to local search if API fails
        const query = searchQuery.toLowerCase();
        const localResults = stocksData.filter(
          stock => 
            stock.symbol.toLowerCase().includes(query) || 
            stock.name.toLowerCase().includes(query)
        ).slice(0, 6);
        
        setSearchResults(localResults);
        setShowSearchResults(true);
      }
    }, 500); // 500ms delay for debounce
    
    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery, stocksData]);
  
  // Event handlers
  const handleViewAllIndices = () => {
    setCurrentPage('all-indices');
  };
  
  const handleMoreNews = () => {
    setCurrentPage('all-news');
  };
  
  const handleViewAllStocks = () => {
    setCurrentPage('all-stocks');
  };
  
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value);
  };
  
  const handleSelectSearchResult = (stock: StockData) => {
    setSelectedStock(stock);
    setSearchQuery('');
    setShowSearchResults(false);
    setCurrentPage('stock-detail');
  };
  
  const toggleMobileMenu = () => {
    setMobileMenuOpen(!mobileMenuOpen);
  };
  
  const handleStockClick = async (stock: StockData) => {
    try {
      // Get the latest quote data for this stock
      const latestQuote = await api.getStockQuote(stock.symbol);
      setSelectedStock({ ...stock, ...latestQuote });
    } catch (error) {
      console.error('Error fetching latest stock data:', error);
      setSelectedStock(stock);
    }
    setCurrentPage('stock-detail');
  };
  
  const handleNewsClick = (newsItem?: NewsItem) => {
    if (newsItem) {
      // If a specific news item was clicked, show its details
      setCurrentNewsItem(newsItem);
      setCurrentPage('news-detail');
    } else {
      // If the "More News" button was clicked, just navigate to all news page
      setCurrentPage('all-news');
    }
  };
  
  const handleIndexClick = (indexItem: MarketIndex) => {
    setCurrentIndexItem(indexItem);
    setCurrentPage('index-detail');
  };
  
  const handleSignInClick = () => {
    setCurrentPage('signin');
  };
  
  const handleLoginFormChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setLoginForm({
      ...loginForm,
      [name]: value
    });
  };
  
  const togglePasswordVisibility = () => {
    setLoginForm({
      ...loginForm,
      showPassword: !loginForm.showPassword
    });
  };
  
  const handleWatchlistClick = () => {
    setCurrentNavItem('watchlists');
    setCurrentPage('signin');
  };
  
  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    alert('Login successful!');
    
    if (currentNavItem === 'watchlists') {
      setCurrentPage('watchlists');
    } else if (currentNavItem === 'portfolio') {
      setCurrentPage('portfolio');
    } else if (currentNavItem === 'mail') {
      setCurrentPage('mail');
    } else {
      setCurrentPage('home');
    }
  };
  
  const navigateHome = () => {
    setCurrentPage('home');
    setCurrentNavItem('home');
  };
  
  const handleNavigation = (page: string) => {
    const authRequiredPages = ['watchlists', 'portfolio', 'mail'];
    
    if (authRequiredPages.includes(page)) {
      setCurrentPage('signin');
      setCurrentNavItem(page);
    } else {
      setCurrentPage(page);
      setCurrentNavItem(page);
    }
  };
  
  // Loading indicator component
  const LoadingIndicator: React.FC = () => (
    <div className="flex justify-center items-center p-8">
      <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-500"></div>
    </div>
  );
  
  // Error message component
  const ErrorMessage: React.FC<{ message: string }> = ({ message }) => (
    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
      <p>{message}</p>
    </div>
  );
  
  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <header className="bg-purple-800 text-white">
        <div className="container mx-auto px-4 py-3">
          <div className="flex justify-between items-center">
            <div className="flex items-center">
              <div 
                className="text-2xl font-bold mr-8 cursor-pointer" 
                onClick={navigateHome}
              >
                Yahoo<span className="italic">Finance</span>
              </div>
              <div className="hidden md:flex space-x-4">
                <button 
                  className={`px-3 py-1 rounded ${currentNavItem === 'home' ? 'bg-purple-700' : 'hover:bg-purple-700'}`}
                  onClick={() => {
                    setCurrentNavItem('home');
                    navigateHome();
                  }}
                >
                  Home
                </button>
                <button 
                  className={`px-3 py-1 rounded ${currentNavItem === 'watchlists' ? 'bg-purple-700' : 'hover:bg-purple-700'}`}
                  onClick={() => {
                    setCurrentNavItem('watchlists');
                    setCurrentPage('signin');
                  }}
                >
                  Watchlists
                </button>
                <button 
                  className={`px-3 py-1 rounded ${currentNavItem === 'portfolio' ? 'bg-purple-700' : 'hover:bg-purple-700'}`}
                  onClick={() => {
                    setCurrentNavItem('portfolio');
                    setCurrentPage('signin');
                  }}
                >
                  My Portfolio
                </button>
                <button 
                  className={`px-3 py-1 rounded ${currentNavItem === 'screeners' ? 'bg-purple-700' : 'hover:bg-purple-700'}`}
                  onClick={() => {
                    setCurrentNavItem('screeners');
                    setCurrentPage('screeners');
                  }}
                >
                  Screeners
                </button>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <div className="hidden md:flex relative" ref={searchRef}>
                <input 
                  type="text" 
                  placeholder="Search for stocks..." 
                  className="text-black pl-9 pr-3 py-1 rounded w-64 focus:outline-none"
                  value={searchQuery}
                  onChange={handleSearchChange}
                  onFocus={() => searchResults.length > 0 && setShowSearchResults(true)}
                />
                <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-500" size={18} />
                
                {/* Search results dropdown */}
                {showSearchResults && searchResults.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-white shadow-lg rounded z-50 max-h-80 overflow-y-auto">
                    {searchResults.map((stock, index) => (
                      <div 
                        key={`${stock.symbol}-${index}`}
                        className="p-2 hover:bg-gray-100 cursor-pointer border-b border-gray-100 last:border-0"
                        onClick={() => handleSelectSearchResult(stock)}
                      >
                        <div className="font-medium">{stock.symbol}</div>
                        <div className="text-sm text-gray-600">{stock.name}</div>
                      </div>
                    ))}
                  </div>
                )}
                
                {showSearchResults && searchResults.length === 0 && searchQuery.trim() !== '' && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-white shadow-lg rounded z-50 p-3 text-center text-gray-500">
                    No results found for "{searchQuery}"
                  </div>
                )}
              </div>
              <button className="hidden md:block hover:bg-purple-700 p-2 rounded">
                <Bell size={20} />
              </button>
              <button 
                className="md:hidden p-2 hover:bg-purple-700 rounded" 
                onClick={toggleMobileMenu}
              >
                {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
              </button>
            </div>
          </div>
          
          {/* Mobile menu */}
          {mobileMenuOpen && (
            <div className="md:hidden mt-2 pb-2">
              <div className="flex mb-2 relative" ref={searchRef}>
                <input 
                  type="text" 
                  placeholder="Search for stocks..." 
                  className="text-black pl-3 pr-3 py-1 rounded w-full focus:outline-none"
                  value={searchQuery}
                  onChange={handleSearchChange}
                  onFocus={() => searchResults.length > 0 && setShowSearchResults(true)}
                />
                
                {/* Mobile search results dropdown */}
                {showSearchResults && searchResults.length > 0 && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-white shadow-lg rounded z-50 max-h-80 overflow-y-auto">
                    {searchResults.map((stock, index) => (
                      <div 
                        key={`${stock.symbol}-${index}`}
                        className="p-2 hover:bg-gray-100 cursor-pointer border-b border-gray-100 last:border-0"
                        onClick={() => handleSelectSearchResult(stock)}
                      >
                        <div className="font-medium">{stock.symbol}</div>
                        <div className="text-sm text-gray-600">{stock.name}</div>
                      </div>
                    ))}
                  </div>
                )}
                
                {showSearchResults && searchResults.length === 0 && searchQuery.trim() !== '' && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-white shadow-lg rounded z-50 p-3 text-center text-gray-500">
                    No results found for "{searchQuery}"
                  </div>
                )}
              </div>
              <div className="flex flex-col space-y-2">
                <button 
                  className={`px-3 py-1 rounded text-left ${currentNavItem === 'home' ? 'bg-purple-700' : 'hover:bg-purple-700'}`}
                  onClick={() => {
                    setCurrentNavItem('home');
                    navigateHome();
                    setMobileMenuOpen(false);
                  }}
                >
                  Home
                </button>
                <button 
                  className={`px-3 py-1 rounded text-left ${currentNavItem === 'watchlists' ? 'bg-purple-700' : 'hover:bg-purple-700'}`}
                  onClick={() => {
                    setCurrentNavItem('watchlists');
                    setCurrentPage('signin');
                    setMobileMenuOpen(false);
                  }}
                >
                  Watchlists
                </button>
                <button 
                  className={`px-3 py-1 rounded text-left ${currentNavItem === 'portfolio' ? 'bg-purple-700' : 'hover:bg-purple-700'}`}
                  onClick={() => {
                    setCurrentNavItem('portfolio');
                    setCurrentPage('signin');
                    setMobileMenuOpen(false);
                  }}
                >
                  My Portfolio
                </button>
                <button 
                  className={`px-3 py-1 rounded text-left ${currentNavItem === 'screeners' ? 'bg-purple-700' : 'hover:bg-purple-700'}`}
                  onClick={() => {
                    setCurrentNavItem('screeners');
                    setCurrentPage('screeners');
                    setMobileMenuOpen(false);
                  }}
                >
                  Screeners
                </button>
              </div>
            </div>
          )}
        </div>
      </header>
      
      {/* Main content */}
      <main className="container mx-auto px-4 py-6">
        {currentPage === 'home' && (
          <>
            {/* Market indices */}
            <div className="mb-6 overflow-x-auto">
              <div className="flex justify-between items-center mb-3">
                <h2 className="text-xl font-bold">Market Indices</h2>
                <button 
                  className="text-blue-600 hover:text-blue-800 text-sm"
                  onClick={handleViewAllIndices}
                >
                  More Indices
                </button>
              </div>
              
              {loading.indices ? (
                <LoadingIndicator />
              ) : error.indices ? (
                <ErrorMessage message={error.indices} />
              ) : (
                <div className="flex space-x-6 min-w-max">
                  {marketIndices.slice(0, 4).map((index, i) => (
                    <div 
                      key={i} 
                      className="bg-white p-3 rounded shadow cursor-pointer hover:shadow-md transition-shadow"
                      onClick={() => handleIndexClick(index)}
                    >
                      <div className="text-sm text-gray-600">{index.name}</div>
                      <div className="flex items-baseline space-x-2">
                        <div className="font-semibold">{index.value}</div>
                        <div className={`text-sm ${index.change && parseFloat(index.change) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {index.change}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left and center columns */}
              <div className="lg:col-span-2 space-y-6">
                {/* AI Market Analysis */}
                <div className="bg-white p-4 rounded shadow">
                  <div className="flex justify-between items-center mb-3">
                    <h2 className="text-xl font-bold flex items-center">
                      <Brain className="w-5 h-5 text-purple-600 mr-2" />
                      AI Market Analysis
                    </h2>
                  </div>
                  <FinancialInsights type="market" />
                </div>
                
                {/* Trending stocks */}
                <div className="bg-white p-4 rounded shadow">
                  <div className="flex justify-between items-center mb-3">
                    <h2 className="text-xl font-bold">Trending Stocks</h2>
                    <button 
                      className="text-blue-600 hover:text-blue-800 text-sm"
                      onClick={handleViewAllStocks}
                    >
                      View All
                    </button>
                  </div>
                  
                  {loading.stocks ? (
                    <LoadingIndicator />
                  ) : error.stocks ? (
                    <ErrorMessage message={error.stocks} />
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200">
                        <thead>
                          <tr>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Symbol</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Price</th>
                            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Change</th>
                            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">% Change</th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                          {trendingStocks.slice(0, 8).map((stock) => (
                            <tr 
                              key={stock.symbol} 
                              className="hover:bg-gray-50 cursor-pointer"
                              onClick={() => handleStockClick(stock)}
                            >
                              <td className="px-4 py-3 whitespace-nowrap font-medium">{stock.symbol}</td>
                              <td className="px-4 py-3 whitespace-nowrap">{stock.name}</td>
                              <td className="px-4 py-3 whitespace-nowrap text-right">${stock.price.toFixed(2)}</td>
                              <td className={`px-4 py-3 whitespace-nowrap text-right ${stock.change >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                {stock.change >= 0 ? '+' : ''}{stock.change.toFixed(2)}
                              </td>
                              <td className={`px-4 py-3 whitespace-nowrap text-right ${stock.changePercent >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                {stock.changePercent >= 0 ? '+' : ''}{stock.changePercent.toFixed(2)}%
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
                
                {/* Market news */}
                <div className="bg-white p-4 rounded shadow">
                  <NewsFeed 
                    limit={4}
                    onNewsClick={handleNewsClick}
                  />
                </div>
              </div>
              
              {/* Right column */}
              <div className="space-y-6">
                {/* Suggested stocks */}
                <div className="bg-white p-4 rounded shadow">
                  <h2 className="text-lg font-semibold mb-3">Stocks to Watch</h2>
                  
                  {loading.stocks ? (
                    <LoadingIndicator />
                  ) : error.stocks ? (
                    <ErrorMessage message={error.stocks} />
                  ) : (
                    <div className="space-y-3">
                      {trendingStocks.slice(0, 5).map((stock) => (
                        <div 
                          key={stock.symbol}
                          className="flex justify-between items-center p-2 hover:bg-gray-50 rounded cursor-pointer"
                          onClick={() => handleStockClick(stock)}
                        >
                          <div>
                            <div className="font-medium text-left">{stock.symbol}</div>
                            <div className="text-xs text-gray-500">{stock.name}</div>
                          </div>
                          <div className="text-right">
                            <div>${stock.price.toFixed(2)}</div>
                            <div className={`text-xs ${stock.changePercent >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                              {stock.changePercent >= 0 ? '+' : ''}{stock.changePercent.toFixed(2)}%
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                
                {/* Economic calendar */}
                <div className="bg-white p-4 rounded shadow">
                  <h2 className="text-lg font-semibold mb-3">Economic Calendar</h2>
                  <div className="space-y-3">
                    {[
                      { event: 'Fed Interest Rate Decision', date: 'Tomorrow, 2:00 PM' },
                      { event: 'Unemployment Report', date: 'Friday, 8:30 AM' },
                      { event: 'GDP Release', date: 'Next Tuesday, 8:30 AM' },
                      { event: 'Consumer Confidence Index', date: 'Next Thursday, 10:00 AM' }
                    ].map((item, i) => (
                      <div key={i} className="p-2 border-b border-gray-200 last:border-0">
                        <div className="font-medium">{item.event}</div>
                        <div className="text-sm text-gray-500">{item.date}</div>
                      </div>
                    ))}
                  </div>
                </div>
                
                {/* Watchlist section */}
                <div className="bg-white p-4 rounded shadow">
                  <h2 className="text-lg font-semibold mb-3">Your Watchlists</h2>
                  <div className="border border-gray-300 rounded p-6 text-center">
                    <div className="text-gray-500 mb-2">Sign in to access your watchlists</div>
                    <button 
                      className="bg-purple-600 text-white px-4 py-2 rounded hover:bg-purple-700"
                      onClick={handleWatchlistClick}
                    >
                      Sign In
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
        
        {/* Navigation pages */}
        {(currentPage === 'watchlists' || 
          currentPage === 'portfolio' || 
          currentPage === 'screeners' || 
          currentPage === 'mail') && (
          <div>
            <div className="mb-4 flex items-center">
              <button 
                className="flex items-center text-purple-600 hover:text-purple-800"
                onClick={navigateHome}
              >
                <ArrowLeft size={18} className="mr-1" />
                Back to Home
              </button>
            </div>
            
            <div className="bg-white p-6 rounded shadow">
              <h1 className="text-2xl font-bold mb-6">{
                currentPage === 'watchlists' ? 'Your Watchlists' :
                currentPage === 'portfolio' ? 'My Portfolio' :
                currentPage === 'screeners' ? 'Stock Screeners' :
                'Yahoo Mail'
              }</h1>
              
              <div className="p-12 text-center border-2 border-dashed border-gray-300 rounded-lg">
                <div className="mb-4">
                  <Bell size={40} className="mx-auto text-gray-400" />
                </div>
                <p className="text-lg text-gray-600">
                  This feature is not available in the MVP version.
                </p>
                <p className="text-sm text-gray-500 mt-2">
                  Check back later for updates or click the button below to return home.
                </p>
                <button
                  onClick={navigateHome}
                  className="mt-6 px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700"
                >
                  Return to Homepage
                </button>
              </div>
            </div>
          </div>
        )}
        
        {/* Stock detail page */}
        {currentPage === 'stock-detail' && selectedStock && (
          <div>
            <div className="mb-4 flex items-center">
              <button 
                className="flex items-center text-purple-600 hover:text-purple-800"
                onClick={navigateHome}
              >
                <ArrowLeft size={18} className="mr-1" />
                Back to Home
              </button>
            </div>
            
            {/* Stock header */}
            <div className="bg-white p-6 rounded shadow mb-6">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h1 className="text-3xl font-bold">{selectedStock.name}</h1>
                  <p className="text-gray-500 text-xl">{selectedStock.symbol}</p>
                </div>
                <div className="text-right">
                  <div className="text-3xl font-bold">${selectedStock.price.toFixed(2)}</div>
                  <div className={`text-lg ${selectedStock.change >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {selectedStock.change >= 0 ? '+' : ''}{selectedStock.change.toFixed(2)} ({selectedStock.changePercent >= 0 ? '+' : ''}{selectedStock.changePercent.toFixed(2)}%)
                  </div>
                </div>
              </div>
              
              {/* Stock chart */}
              {loading.chart ? (
                <LoadingIndicator />
              ) : error.chart ? (
                <ErrorMessage message={error.chart} />
              ) : (
                <div className="h-96 mb-8">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} key={`${selectedStock.symbol}-${selectedTimeframe}`}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis 
                        domain={['auto', 'auto']}
                        tickFormatter={(value) => `$${value}`}
                      />
                      <Tooltip 
                        formatter={(value: number) => [`$${value.toFixed(2)}`, 'Price']}
                        labelFormatter={(label) => `${label}`}
                      />
                      <Legend />
                      <Line 
                        name={`${selectedStock.symbol} Price`}
                        type="monotone" 
                        dataKey="value" 
                        stroke="#7e3af2" 
                        strokeWidth={2} 
                        dot={false}
                        activeDot={{ r: 6 }} 
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
              
              {/* Time period selector */}
              <div className="flex space-x-2 justify-center mb-4">
                {['1D', '1W', '1M', '3M', '6M', 'YTD', '1Y', '5Y', 'MAX'].map((period) => (
                  <button 
                    key={period} 
                    className={`px-3 py-1 rounded transition-colors ${period === selectedTimeframe ? 'bg-purple-600 text-white' : 'bg-gray-200 hover:bg-gray-300'}`}
                    onClick={() => setSelectedTimeframe(period)}
                  >
                    {period}
                  </button>
                ))}
              </div>
            </div>
            
            {/* Key stats */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
              <div className="bg-gray-50 p-4 rounded shadow">
                <div className="text-gray-500 text-sm">Previous Close</div>
                <div className="font-bold text-lg">${selectedStock.previousClose ? selectedStock.previousClose.toFixed(2) : (selectedStock.price - selectedStock.change).toFixed(2)}</div>
              </div>
              <div className="bg-gray-50 p-4 rounded shadow">
                <div className="text-gray-500 text-sm">Open</div>
                <div className="font-bold text-lg">${selectedStock.open ? selectedStock.open.toFixed(2) : (selectedStock.price - (selectedStock.change * 0.3)).toFixed(2)}</div>
              </div>
              <div className="bg-gray-50 p-4 rounded shadow">
                <div className="text-gray-500 text-sm">Day's Range</div>
                <div className="font-bold text-lg">
                  ${selectedStock.low ? selectedStock.low.toFixed(2) : (selectedStock.price - Math.abs(selectedStock.change * 1.2)).toFixed(2)} - ${selectedStock.high ? selectedStock.high.toFixed(2) : (selectedStock.price + Math.abs(selectedStock.change * 0.8)).toFixed(2)}
                </div>
              </div>
              <div className="bg-gray-50 p-4 rounded shadow">
                <div className="text-gray-500 text-sm">Volume</div>
                <div className="font-bold text-lg">
                  {selectedStock.volume ? selectedStock.volume.toLocaleString() : Math.round(selectedStock.price * 1000000).toLocaleString()}
                </div>
              </div>
            </div>
            
            {/* Tabs */}
            <div className="bg-white rounded shadow mb-6">
              <div className="border-b border-gray-200">
                <nav className="flex -mb-px">
                  <button className="py-4 px-6 border-b-2 border-purple-600 font-medium text-purple-600">Summary</button>
                </nav>
              </div>
              
              <div className="p-6">
                {/* Company description */}
                {loading.overview ? (
                  <LoadingIndicator />
                ) : error.overview ? (
                  <ErrorMessage message={error.overview} />
                ) : (
                  <div className="mb-8">
                    <h2 className="text-xl font-semibold mb-4">About {selectedStock.name}</h2>
                    <p className="text-gray-700 mb-4">
                      {companyOverview?.Description || 
                        `${selectedStock.name} (${selectedStock.symbol}) is a leading company in the ${
                          ['technology', 'finance', 'healthcare', 'consumer goods', 'energy', 'telecommunications'][selectedStock.symbol.length % 6]
                        } sector. The company has a strong market position and continues to innovate in its field.`
                      }
                    </p>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div>
                        <div className="text-gray-500 text-sm">CEO</div>
                        <div className="font-medium">{companyOverview?.CEO || `John ${selectedStock.symbol.charAt(0)}. Smith`}</div>
                      </div>
                      <div>
                        <div className="text-gray-500 text-sm">Employees</div>
                        <div className="font-medium">{companyOverview?.FullTimeEmployees || (Math.round(Math.random() * 90 + 10) * 1000).toLocaleString()}</div>
                      </div>
                      <div>
                        <div className="text-gray-500 text-sm">Headquarters</div>
                        <div className="font-medium">
                          {companyOverview?.Address ? 
                            `${companyOverview.Address}, ${companyOverview.Country}` : 
                            `${['New York', 'San Francisco', 'Chicago', 'Seattle', 'Boston', 'Austin'][selectedStock.symbol.length % 6]}, USA`
                          }
                        </div>
                      </div>
                      <div>
                        <div className="text-gray-500 text-sm">Founded</div>
                        <div className="font-medium">{companyOverview?.IPODate?.split('-')[0] || 1950 + (selectedStock.symbol.length * 5)}</div>
                      </div>
                    </div>
                  </div>
                )}
                
                {/* Analyst ratings */}
                <div className="mb-8">
                  <h2 className="text-xl font-semibold mb-4">Analyst Ratings & Price Targets</h2>
                  <div className="flex flex-col md:flex-row items-start mb-6">
                    <div className="w-full md:w-1/3 mb-4 md:mb-0 md:pr-6">
                      <div className="bg-gray-50 p-4 rounded text-center">
                        <div className="text-sm text-gray-500 mb-1">Average Rating</div>
                        <div className="text-3xl font-bold text-purple-600">{(3.5 + (selectedStock.changePercent / 10)).toFixed(1)}</div>
                        <div className="flex justify-center mt-2">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <span key={star} className={`text-xl ${star <= Math.round(3.5 + (selectedStock.changePercent / 10)) ? 'text-yellow-400' : 'text-gray-300'}`}>★</span>
                          ))}
                        </div>
                        <div className="text-sm text-gray-500 mt-2">Based on {12 + Math.floor(selectedStock.symbol.length * 2)} analyst ratings</div>
                      </div>
                    </div>
                    <div className="w-full md:w-2/3">
                      <div className="flex items-center mb-2">
                        <div className="w-20 text-sm">Strong Buy</div>
                        <div className="w-full bg-gray-200 rounded-full h-2.5 mx-2">
                          <div className="bg-green-600 h-2.5 rounded-full" style={{ width: `${40 + (selectedStock.changePercent > 0 ? selectedStock.changePercent * 5 : 0)}%` }}></div>
                        </div>
                        <div className="w-12 text-right text-sm">{40 + Math.round(selectedStock.changePercent > 0 ? selectedStock.changePercent * 5 : 0)}%</div>
                      </div>
                      <div className="flex items-center mb-2">
                        <div className="w-20 text-sm">Buy</div>
                        <div className="w-full bg-gray-200 rounded-full h-2.5 mx-2">
                          <div className="bg-green-500 h-2.5 rounded-full" style={{ width: '25%' }}></div>
                        </div>
                        <div className="w-12 text-right text-sm">25%</div>
                      </div>
                      <div className="flex items-center mb-2">
                        <div className="w-20 text-sm">Hold</div>
                        <div className="w-full bg-gray-200 rounded-full h-2.5 mx-2">
                          <div className="bg-gray-500 h-2.5 rounded-full" style={{ width: `${20 - (selectedStock.changePercent > 0 ? selectedStock.changePercent * 2 : 0)}%` }}></div>
                        </div>
                        <div className="w-12 text-right text-sm">{20 - Math.round(selectedStock.changePercent > 0 ? selectedStock.changePercent * 2 : 0)}%</div>
                      </div>
                      <div className="flex items-center mb-2">
                        <div className="w-20 text-sm">Sell</div>
                        <div className="w-full bg-gray-200 rounded-full h-2.5 mx-2">
                          <div className="bg-red-500 h-2.5 rounded-full" style={{ width: `${10 - (selectedStock.changePercent > 0 ? selectedStock.changePercent : 0) + (selectedStock.changePercent < 0 ? Math.abs(selectedStock.changePercent) * 2 : 0)}%` }}></div>
                        </div>
                        <div className="w-12 text-right text-sm">{10 - Math.round(selectedStock.changePercent > 0 ? selectedStock.changePercent : 0) + Math.round(selectedStock.changePercent < 0 ? Math.abs(selectedStock.changePercent) * 2 : 0)}%</div>
                      </div>
                      <div className="flex items-center">
                        <div className="w-20 text-sm">Strong Sell</div>
                        <div className="w-full bg-gray-200 rounded-full h-2.5 mx-2">
                          <div className="bg-red-600 h-2.5 rounded-full" style={{ width: `${5 + (selectedStock.changePercent < 0 ? Math.abs(selectedStock.changePercent) * 3 : 0)}%` }}></div>
                        </div>
                        <div className="w-12 text-right text-sm">{5 + Math.round(selectedStock.changePercent < 0 ? Math.abs(selectedStock.changePercent) * 3 : 0)}%</div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="bg-gray-50 p-4 rounded">
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="font-medium">Price Target Summary</h3>
                      <span className="text-sm text-gray-500">Last updated: Today</span>
                    </div>
                    <div className="grid grid-cols-3 gap-4">
                      <div className="text-center">
                        <div className="text-sm text-gray-500">Low</div>
                        <div className="font-bold">${companyOverview?.AnalystTargetPrice ? (parseFloat(companyOverview.AnalystTargetPrice) * 0.8).toFixed(2) : (selectedStock.price * 0.8).toFixed(2)}</div>
                      </div>
                      <div className="text-center">
                        <div className="text-sm text-gray-500">Average</div>
                        <div className="font-bold">${companyOverview?.AnalystTargetPrice || (selectedStock.price * 1.2).toFixed(2)}</div>
                      </div>
                      <div className="text-center">
                        <div className="text-sm text-gray-500">High</div>
                        <div className="font-bold">${companyOverview?.AnalystTargetPrice ? (parseFloat(companyOverview.AnalystTargetPrice) * 1.2).toFixed(2) : (selectedStock.price * 1.4).toFixed(2)}</div>
                      </div>
                    </div>
                    <div className="mt-4 pt-4 border-t border-gray-200">
                      <div className="text-sm text-gray-600">
                        Average price target represents a {companyOverview?.AnalystTargetPrice ? (((parseFloat(companyOverview.AnalystTargetPrice) / selectedStock.price) - 1) * 100).toFixed(2) : (((selectedStock.price * 1.2) / selectedStock.price - 1) * 100).toFixed(2)}% {companyOverview?.AnalystTargetPrice ? (parseFloat(companyOverview.AnalystTargetPrice) > selectedStock.price ? 'increase' : 'decrease') : 'increase'} from the current price of ${selectedStock.price.toFixed(2)}
                      </div>
                    </div>
                  </div>
                </div>
                
                {/* Financial Highlights */}
                <div className="mb-8">
                  <h2 className="text-xl font-semibold mb-4">Financial Highlights</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <h3 className="font-medium mb-3 text-gray-700">Income Statement</h3>
                      <div className="space-y-2">
                        <div className="flex justify-between items-center p-2 bg-gray-50 rounded">
                          <div className="text-sm text-gray-600">Revenue (TTM)</div>
                          <div className="font-medium">${companyOverview?.RevenueTTM ? parseFloat(companyOverview.RevenueTTM) / 1000000 + 'M' : (selectedStock.price * 1000 + selectedStock.symbol.length * 1000).toFixed(2) + 'M'}</div>
                        </div>
                        <div className="flex justify-between items-center p-2 bg-gray-50 rounded">
                          <div className="text-sm text-gray-600">Gross Profit (TTM)</div>
                          <div className="font-medium">${companyOverview?.GrossProfitTTM ? parseFloat(companyOverview.GrossProfitTTM) / 1000000 + 'M' : (selectedStock.price * 400 + selectedStock.symbol.length * 200).toFixed(2) + 'M'}</div>
                        </div>
                        <div className="flex justify-between items-center p-2 bg-gray-50 rounded">
                          <div className="text-sm text-gray-600">EPS (TTM)</div>
                          <div className="font-medium">${companyOverview?.EPS || (selectedStock.price / 20).toFixed(2)}</div>
                        </div>
                        <div className="flex justify-between items-center p-2 bg-gray-50 rounded">
                          <div className="text-sm text-gray-600">Profit Margin</div>
                          <div className="font-medium">{companyOverview?.ProfitMargin ? (parseFloat(companyOverview.ProfitMargin) * 100).toFixed(2) + '%' : ((selectedStock.changePercent + 10) / 2).toFixed(2) + '%'}</div>
                        </div>
                        <div className="flex justify-between items-center p-2 bg-gray-50 rounded">
                          <div className="text-sm text-gray-600">Quarterly Earnings Growth YoY</div>
                          <div className="font-medium">{companyOverview?.QuarterlyEarningsGrowthYOY ? (parseFloat(companyOverview.QuarterlyEarningsGrowthYOY) * 100).toFixed(2) + '%' : (selectedStock.changePercent + 12).toFixed(2) + '%'}</div>
                        </div>
                      </div>
                    </div>
                    <div>
                      <h3 className="font-medium mb-3 text-gray-700">Balance Sheet</h3>
                      <div className="space-y-2">
                        <div className="flex justify-between items-center p-2 bg-gray-50 rounded">
                          <div className="text-sm text-gray-600">Market Cap</div>
                          <div className="font-medium">${companyOverview?.MarketCapitalization ? parseFloat(companyOverview.MarketCapitalization) / 1000000 + 'M' : (selectedStock.price * 1000 * (selectedStock.symbol.length * 10)).toFixed(2) + 'M'}</div>
                        </div>
                        <div className="flex justify-between items-center p-2 bg-gray-50 rounded">
                          <div className="text-sm text-gray-600">P/E Ratio</div>
                          <div className="font-medium">{companyOverview?.PERatio || ((selectedStock.price / (selectedStock.price / 20)).toFixed(2))}</div>
                        </div>
                        <div className="flex justify-between items-center p-2 bg-gray-50 rounded">
                          <div className="text-sm text-gray-600">Dividend Yield</div>
                          <div className="font-medium">{companyOverview?.DividendYield ? (parseFloat(companyOverview.DividendYield) * 100).toFixed(2) + '%' : (0.5 + (selectedStock.changePercent > 0 ? selectedStock.changePercent / 10 : 0)).toFixed(2) + '%'}</div>
                        </div>
                        <div className="flex justify-between items-center p-2 bg-gray-50 rounded">
                          <div className="text-sm text-gray-600">52-Week High</div>
                          <div className="font-medium">${companyOverview?.['52WeekHigh'] || (selectedStock.price * 1.3).toFixed(2)}</div>
                        </div>
                        <div className="flex justify-between items-center p-2 bg-gray-50 rounded">
                          <div className="text-sm text-gray-600">52-Week Low</div>
                          <div className="font-medium">${companyOverview?.['52WeekLow'] || (selectedStock.price * 0.7).toFixed(2)}</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                
                {/* AI Financial Insights */}
                <div className="mb-8">
                  <FinancialInsights symbol={selectedStock.symbol} type="stock" />
                </div>
                
                {/* Stock news */}
                <div className="mb-8">
                  <NewsFeed 
                    symbol={selectedStock.symbol}
                    limit={3}
                    onNewsClick={handleNewsClick}
                  />
                </div>

                {/* Upcoming events */}
                <div className="mb-8">
                  <h2 className="text-xl font-semibold mb-4">Upcoming Events</h2>
                  <div className="space-y-4">
                    <div className="p-4 border border-gray-200 rounded">
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-medium">Q{Math.ceil(Math.random() * 4)} Earnings Release</div>
                          <div className="text-sm text-gray-500 mt-1">Estimated: {['April', 'May', 'June', 'July','August'][Math.floor(Math.random() * 5)]} {Math.ceil(Math.random() * 15) + 15}, 2025</div>
                        </div>
                        <div className="text-sm bg-purple-100 text-purple-800 px-2 py-1 rounded-full">Upcoming</div>
                      </div>
                    </div>
                    <div className="p-4 border border-gray-200 rounded">
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-medium">Annual Shareholder Meeting</div>
                          <div className="text-sm text-gray-500 mt-1">{['May', 'June', 'July'][Math.floor(Math.random() * 3)]} {Math.ceil(Math.random() * 20) + 10}, 2025</div>
                        </div>
                        <div className="text-sm bg-purple-100 text-purple-800 px-2 py-1 rounded-full">Upcoming</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Similar stocks */}
            <div className="bg-white p-6 rounded shadow">
              <h2 className="text-xl font-semibold mb-4">Similar Stocks</h2>
              {loading.stocks ? (
                <LoadingIndicator />
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead>
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Symbol</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                        <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Price</th>
                        <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">% Change</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {stocksData
                        .filter(stock => stock.symbol !== selectedStock.symbol)
                        .slice(0, 5)
                        .map((stock) => (
                          <tr 
                            key={stock.symbol} 
                            className="hover:bg-gray-50 cursor-pointer"
                            onClick={() => handleStockClick(stock)}
                          >
                            <td className="px-4 py-3 whitespace-nowrap font-medium">{stock.symbol}</td>
                            <td className="px-4 py-3 whitespace-nowrap">{stock.name}</td>
                            <td className="px-4 py-3 whitespace-nowrap text-right">${stock.price.toFixed(2)}</td>
                            <td className={`px-4 py-3 whitespace-nowrap text-right ${stock.changePercent >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                              {stock.changePercent >= 0 ? '+' : ''}{stock.changePercent.toFixed(2)}%
                            </td>
                          </tr>
                        ))
                      }
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
        
        {/* News detail page */}
        {currentPage === 'news-detail' && currentNewsItem && (
          <div>
            <div className="mb-4 flex items-center">
              <button 
                className="flex items-center text-purple-600 hover:text-purple-800"
                onClick={navigateHome}
              >
                <ArrowLeft size={18} className="mr-1" />
                Back to Home
              </button>
            </div>
            
            <div className="bg-white p-6 rounded shadow">
              <h1 className="text-2xl font-bold mb-2">{currentNewsItem.title}</h1>
              <div className="text-gray-500 mb-6">Published {currentNewsItem.time}</div>
              
              <div className="prose max-w-none">
                <p className="mb-4">
                  {currentNewsItem.content}
                </p>
                {currentNewsItem.sentiment && (
                  <div className="mb-4 p-3 bg-gray-50 rounded">
                    <p className="font-medium">Market Sentiment: 
                      <span className={`ml-2 px-2 py-1 rounded-full text-sm ${
                        currentNewsItem.sentiment === 'Bullish' ? 'bg-green-100 text-green-800' :
                        currentNewsItem.sentiment === 'Bearish' ? 'bg-red-100 text-red-800' :
                        'bg-gray-100 text-gray-800'
                      }`}>
                        {currentNewsItem.sentiment}
                      </span>
                    </p>
                  </div>
                )}
                <p className="mb-4">
                  The financial markets saw significant movement today as investors reacted to the latest economic data and corporate announcements.
                </p>
                <p>
                  "We're closely monitoring these developments and advising our clients to maintain a balanced portfolio," said Jane Johnson, Chief Market Strategist at Capital Investments.
                </p>
              </div>
              
              <div className="mt-8 pt-6 border-t border-gray-200">
                <h2 className="text-lg font-semibold mb-3">Related News</h2>
                <div className="space-y-3">
                  {(newsWebSocket.generalNews || newsItems)
                    .filter(item => item.id !== currentNewsItem.id)
                    .slice(0, 3)
                    .map((item, i) => (
                      <div 
                        key={item.id || i} 
                        className="pb-2 border-b border-gray-200 last:border-0 cursor-pointer hover:bg-gray-50"
                        onClick={() => handleNewsClick(item)}
                      >
                        <div className="block">
                          <h3 className="font-medium hover:text-blue-600">{item.title}</h3>
                          <div className="text-sm text-gray-500 mt-1">{item.timeAgo || item.time}</div>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </div>
        )}
        
        {/* Index detail page */}
        {currentPage === 'index-detail' && currentIndexItem && (
          <div>
            <div className="mb-4 flex items-center">
              <button 
                className="flex items-center text-purple-600 hover:text-purple-800"
                onClick={navigateHome}
              >
                <ArrowLeft size={18} className="mr-1" />
                Back to Home
              </button>
            </div>
            
            <div className="bg-white p-6 rounded shadow mb-6">
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h1 className="text-3xl font-bold">{currentIndexItem.name}</h1>
                  <p className="text-gray-500 text-xl">Market Index</p>
                </div>
                <div className="text-right">
                  <div className="text-3xl font-bold">{currentIndexItem.value}</div>
                  <div className={`text-lg ${currentIndexItem.change && parseFloat(currentIndexItem.change) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {currentIndexItem.change}
                  </div>
                </div>
              </div>
              
              <div className="h-96 mb-8">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={generateIndexChartData(currentIndexItem, selectedTimeframe)} key={`${currentIndexItem.name}-${selectedTimeframe}`}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis 
                      domain={['auto', 'auto']}
                      tickFormatter={(value) => value.toLocaleString()}
                    />
                    <Tooltip 
                      formatter={(value: number) => [value.toLocaleString(), 'Value']}
                      labelFormatter={(label) => `${label}`}
                    />
                    <Legend />
                    <Line 
                      name={`${currentIndexItem.name}`}
                      type="monotone" 
                      dataKey="value" 
                      stroke="#7e3af2" 
                      strokeWidth={2} 
                      dot={false}
                      activeDot={{ r: 6 }} 
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              
              {/* Time period selector */}
              <div className="flex space-x-2 justify-center mb-4">
                {['1D', '1W', '1M', '3M', '6M', 'YTD', '1Y', '5Y', 'MAX'].map((period) => (
                  <button 
                    key={period} 
                    className={`px-3 py-1 rounded transition-colors ${period === selectedTimeframe ? 'bg-purple-600 text-white' : 'bg-gray-200 hover:bg-gray-300'}`}
                    onClick={() => setSelectedTimeframe(period)}
                  >
                    {period}
                  </button>
                ))}
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-gray-50 p-4 rounded">
                  <h2 className="text-lg font-semibold mb-3">About {currentIndexItem.name}</h2>
                  <p className="text-gray-700">
                    The {currentIndexItem.name} is a stock market index that measures the performance of {
                      currentIndexItem.name === 'S&P 500' ? '500 large companies listed on stock exchanges in the United States' :
                      currentIndexItem.name === 'Dow 30' ? '30 large, publicly-owned blue-chip companies trading on the New York Stock Exchange and the NASDAQ' :
                      currentIndexItem.name === 'Nasdaq' ? 'over 3,000 stocks listed on the Nasdaq stock exchange, with a strong focus on technology companies' :
                      currentIndexItem.name === 'Russell 2000' ? '2,000 small-cap U.S. companies' :
                      currentIndexItem.name === 'VIX' ? 'market expectations of near-term volatility conveyed by S&P 500 stock index option prices' :
                      currentIndexItem.name === 'NYSE' ? 'all common stocks listed on the New York Stock Exchange' :
                      currentIndexItem.name === 'Gold' ? 'the price of gold per ounce in US dollars' :
                      currentIndexItem.name === 'Oil' ? 'the price of crude oil per barrel in US dollars' :
                      currentIndexItem.name === '10-Yr Bond' ? 'the yield of U.S. Treasury securities maturing in 10 years' :
                      currentIndexItem.name === 'EUR/USD' ? 'the exchange rate between the Euro and US Dollar' :
                      'a collection of securities within a specific market segment'
                    }.
                  </p>
                </div>
                <div className="bg-gray-50 p-4 rounded">
                  <h2 className="text-lg font-semibold mb-3">Top Components</h2>
                  <div className="space-y-2">
                    {stocksData.slice(0, 5).map((stock, i) => (
                      <div 
                        key={i}
                        className="flex justify-between items-center p-2 hover:bg-gray-100 rounded cursor-pointer"
                        onClick={() => handleStockClick(stock)}
                      >
                        <div className="font-medium">{stock.symbol}</div>
                        <div className={`${stock.change >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {stock.change >= 0 ? '+' : ''}{stock.changePercent.toFixed(2)}%
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            
            {/* Related indices */}
            <div className="bg-white p-6 rounded shadow">
              <h2 className="text-xl font-semibold mb-4">Related Indices</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {marketIndices
                  .filter(index => index.name !== currentIndexItem.name)
                  .slice(0, 6)
                  .map((index, i) => (
                    <div 
                      key={i} 
                      className="flex justify-between items-center p-3 border border-gray-200 rounded hover:bg-gray-50 cursor-pointer"
                      onClick={() => handleIndexClick(index)}
                    >
                      <div className="font-medium">{index.name}</div>
                      <div className="flex flex-col items-end">
                        <div className="font-semibold">{index.value}</div>
                        <div className={`text-sm ${index.change && parseFloat(index.change) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                          {index.change}
                        </div>
                      </div>
                    </div>
                  ))
                }
              </div>
            </div>
          </div>
        )}
        
        {/* All Indices Page */}
        {currentPage === 'all-indices' && (
          <div>
            <div className="mb-4 flex items-center">
              <button 
                className="flex items-center text-purple-600 hover:text-purple-800"
                onClick={navigateHome}
              >
                <ArrowLeft size={18} className="mr-1" />
                Back to Home
              </button>
            </div>
            
            <div className="bg-white p-6 rounded shadow">
              <h1 className="text-2xl font-bold mb-6">Market Indices</h1>
              
              {loading.indices ? (
                <LoadingIndicator />
              ) : error.indices ? (
                <ErrorMessage message={error.indices} />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {marketIndices.map((index, i) => (
                    <div 
                      key={i} 
                      className="bg-white p-4 border border-gray-200 rounded shadow hover:shadow-md cursor-pointer"
                      onClick={() => handleIndexClick(index)}
                    >
                      <div className="flex justify-between items-center">
                        <div>
                          <div className="font-bold text-lg">{index.name}</div>
                          <div className="text-sm text-gray-600">Market Index</div>
                        </div>
                        <div className="text-right">
                          <div className="font-semibold text-lg">{index.value}</div>
                          <div className={`text-sm ${index.change && parseFloat(index.change) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                            {index.change}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
        
        {/* All News Page */}
        {currentPage === 'all-news' && (
          <div>
            <div className="mb-4 flex items-center">
              <button 
                className="flex items-center text-purple-600 hover:text-purple-800"
                onClick={navigateHome}
              >
                <ArrowLeft size={18} className="mr-1" />
                Back to Home
              </button>
            </div>
            
            <div className="bg-white p-6 rounded shadow">
              <h1 className="text-2xl font-bold mb-6">Latest Market News</h1>
              
              <div className="mb-4">
                <NewsFeed 
                  limit={20}
                  onNewsClick={handleNewsClick}
                />
              </div>
            </div>
          </div>
        )}
        
        {/* All Stocks Page */}
        {currentPage === 'all-stocks' && (
          <div>
            <div className="mb-4 flex items-center">
              <button 
                className="flex items-center text-purple-600 hover:text-purple-800"
                onClick={navigateHome}
              >
                <ArrowLeft size={18} className="mr-1" />
                Back to Home
              </button>
            </div>
            
            <div className="bg-white p-6 rounded shadow">
              <h1 className="text-2xl font-bold mb-6">All Stocks</h1>
              
              {loading.stocks ? (
                <LoadingIndicator />
              ) : error.stocks ? (
                <ErrorMessage message={error.stocks} />
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Symbol</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                        <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Price</th>
                        <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Change</th>
                        <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">% Change</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {stocksData.map((stock) => (
                        <tr 
                          key={stock.symbol} 
                          className="hover:bg-gray-50 cursor-pointer"
                          onClick={() => handleStockClick(stock)}
                        >
                          <td className="px-6 py-4 whitespace-nowrap font-medium">{stock.symbol}</td>
                          <td className="px-6 py-4 whitespace-nowrap">{stock.name}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-right">${stock.price.toFixed(2)}</td>
                          <td className={`px-6 py-4 whitespace-nowrap text-right ${stock.change >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                            {stock.change >= 0 ? '+' : ''}{stock.change.toFixed(2)}
                          </td>
                          <td className={`px-6 py-4 whitespace-nowrap text-right ${stock.change >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                            {stock.changePercent >= 0 ? '+' : ''}{stock.changePercent.toFixed(2)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
        
        {/* Sign-in page */}
        {currentPage === 'signin' && (
          <div className="max-w-md mx-auto">
            <div className="mb-4 flex items-center">
              <button 
                className="flex items-center text-purple-600 hover:text-purple-800"
                onClick={navigateHome}
              >
                <ArrowLeft size={18} className="mr-1" />
                Back to Home
              </button>
            </div>
            
            <div className="bg-white p-6 rounded shadow">
              <div className="text-center mb-6">
                <div className="text-2xl font-bold">
                  Yahoo<span className="italic">Finance</span>
                </div>
                <h1 className="text-xl font-semibold mt-2">Sign in to Yahoo Finance</h1>
                {currentNavItem !== 'signin' && currentNavItem !== 'home' && (
                  <p className="text-sm text-gray-600 mt-2">
                    Sign in to access {
                      currentNavItem === 'watchlists' ? 'your watchlists' :
                      currentNavItem === 'portfolio' ? 'your portfolio' :
                      currentNavItem === 'mail' ? 'your mail' :
                      'this feature'
                    }
                  </p>
                )}
              </div>
              
              <form onSubmit={handleLoginSubmit}>
                <div className="mb-4">
                  <label className="block text-gray-700 text-sm font-medium mb-2" htmlFor="email">
                    Email Address
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                      <User size={18} className="text-gray-400" />
                    </div>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                      placeholder="Enter your email address"
                      value={loginForm.email}
                      onChange={handleLoginFormChange}
                      required
                    />
                  </div>
                </div>
                
                <div className="mb-6">
                  <label className="block text-gray-700 text-sm font-medium mb-2" htmlFor="password">
                    Password
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                      <Lock size={18} className="text-gray-400" />
                    </div>
                    <input
                      id="password"
                      name="password"
                      type={loginForm.showPassword ? "text" : "password"}
                      className="w-full pl-10 pr-10 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                      placeholder="Enter your password"
                      value={loginForm.password}
                      onChange={handleLoginFormChange}
                      required
                    />
                    <div 
                      className="absolute inset-y-0 right-0 flex items-center pr-3 cursor-pointer"
                      onClick={togglePasswordVisibility}
                    >
                      {loginForm.showPassword ? 
                        <EyeOff size={18} className="text-gray-400" /> : 
                        <Eye size={18} className="text-gray-400" />
                      }
                    </div>
                  </div>
                </div>
                
                <div className="mb-4">
                  <button
                    type="submit"
                    className="w-full bg-purple-600 text-white py-2 px-4 rounded hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-opacity-50"
                  >
                    Sign In
                  </button>
                </div>
                
                <div className="text-center">
                  <a href="#" className="text-purple-600 hover:text-purple-800 text-sm">
                    Forgot password?
                  </a>
                  <div className="mt-4 text-gray-600 text-sm">
                    Do not have an account? 
                    <a href="#" className="text-purple-600 hover:text-purple-800 ml-1">
                      Sign up now
                    </a>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
      
      {/* Footer */}
      <footer className="bg-gray-800 text-white py-6 mt-8">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div>
              <h3 className="text-lg font-semibold mb-3">Yahoo Finance</h3>
              <ul className="space-y-2">
                <li>
                  <button 
                    onClick={() => handleNavigation('home')} 
                    className="text-gray-300 hover:text-white"
                  >
                    Home
                  </button>
                </li>
                <li>
                  <button 
                    onClick={() => handleNavigation('mail')} 
                    className="text-gray-300 hover:text-white"
                  >
                    Mail
                  </button>
                </li>
                <li>
                  <button 
                    className="text-gray-300 hover:text-white"
                  >
                    News
                  </button>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="text-lg font-semibold mb-3">Tools</h3>
              <ul className="space-y-2">
                <li>
                  <button 
                    onClick={() => handleNavigation('portfolio')} 
                    className="text-gray-300 hover:text-white"
                  >
                    Portfolio Manager
                  </button>
                </li>
                <li>
                  <button 
                    className="text-gray-300 hover:text-white"
                  >
                    Currency Converter
                  </button>
                </li>
                <li>
                  <button 
                    onClick={() => handleNavigation('watchlists')} 
                    className="text-gray-300 hover:text-white"
                  >
                    Watchlists
                  </button>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="text-lg font-semibold mb-3">Connect</h3>
              <div className="flex space-x-4 mb-4">
                <a href="#" className="text-gray-300 hover:text-white"><Globe size={24} /></a>
                <a href="#" className="text-gray-300 hover:text-white"><TrendingUp size={24} /></a>
                <a href="#" className="text-gray-300 hover:text-white"><Bell size={24} /></a>
              </div>
              <div className="text-sm text-gray-400">
                <p>© 2025 Yahoo Finance Clone</p>
                <p className="mt-1">A demo application</p>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default YahooFinanceClone;