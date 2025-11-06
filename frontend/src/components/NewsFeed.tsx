// src/components/NewsFeed.tsx
import React, { useEffect, useState, useContext } from 'react';
import { NewsWebSocketContext } from '../App';
import { NewsItem } from '../types/newsWebSocketTypes';
import api from '../api';

interface NewsFeedProps {
  limit?: number;
  symbol?: string | null;
  onNewsClick?: (newsItem?: NewsItem) => void; // Make the newsItem parameter optional
}

const NewsFeed: React.FC<NewsFeedProps> = ({ 
  limit = 4, 
  symbol = null, 
  onNewsClick 
}) => {
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const newsWebSocket = useContext(NewsWebSocketContext);
  
  // Get news from WebSocket or fall back to API
  useEffect(() => {
    const fetchInitialNews = async () => {
      // If WebSocket connected and we have news, don't need to fetch
      if (newsWebSocket.status === 'connected') {
        if (symbol && newsWebSocket.symbolNews[symbol]?.length > 0) {
          setLoading(false);
          return;
        } else if (!symbol && newsWebSocket.generalNews.length > 0) {
          setLoading(false);
          return;
        }
      }
      
      try {
        setLoading(true);
        
        // Try to fetch initial news data from REST API as fallback
        if (symbol) {
          await api.getCompanyNews(symbol);
          // We don't need to set state here as WebSocket will provide live data
        } else {
          await api.getNews(limit);
          // We don't need to set state here as WebSocket will provide live data
        }
        
        setLoading(false);
      } catch (err) {
        console.error('Error fetching news data:', err);
        setError('Failed to load news. Using fallback data.');
        setLoading(false);
      }
    };
    
    fetchInitialNews();
  }, [symbol, limit, newsWebSocket.status, newsWebSocket.generalNews, newsWebSocket.symbolNews]);
  
  // Subscribe to symbol news when symbol changes
  useEffect(() => {
    if (symbol && newsWebSocket.status === 'connected') {
      newsWebSocket.subscribeToSymbol(symbol);
    }
    
    // Cleanup subscription when component unmounts or symbol changes
    return () => {
      if (symbol && newsWebSocket.status === 'connected') {
        newsWebSocket.unsubscribeFromSymbol(symbol);
      }
    };
  }, [symbol, newsWebSocket]);
  
  // Determine which news to display
  const displayNews = symbol && newsWebSocket.symbolNews[symbol]
    ? newsWebSocket.symbolNews[symbol].slice(0, limit) 
    : newsWebSocket.generalNews.slice(0, limit);
  
  // Loading indicator component
  const LoadingIndicator = () => (
    <div className="flex justify-center items-center p-8">
      <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-500"></div>
    </div>
  );
  
  // Error message component
  const ErrorMessage = ({ message }: { message: string }) => (
    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
      <p>{message}</p>
    </div>
  );
  
  // WebSocket connection status indicator
  const ConnectionStatus = () => (
    <div className={`ws-status ${newsWebSocket.status === 'connected' ? 'connected' : 'disconnected'}`}>
      {newsWebSocket.status === 'connected' ? 'Live Updates Active' : 'Live Updates Inactive'}
    </div>
  );
  
  return (
    <div className="news-feed">
      <div className="flex justify-between items-center mb-3">
        <h2 className="text-xl font-bold">
          {symbol ? `${symbol} News` : 'Latest Market News'}
        </h2>
        <div className="flex items-center">
          <ConnectionStatus />
          <button 
            className="text-blue-600 hover:text-blue-800 text-sm ml-4"
            onClick={() => onNewsClick && onNewsClick()} // This is now valid with optional parameter
          >
            More News
          </button>
        </div>
      </div>
      
      {loading ? (
        <LoadingIndicator />
      ) : error ? (
        <ErrorMessage message={error} />
      ) : (
        <div className="space-y-4">
          {displayNews.length > 0 ? (
            displayNews.map((item, i) => (
              <div 
                key={item.id || i} 
                className={`p-3 border-b border-gray-200 last:border-0 
                  hover:bg-gray-50 cursor-pointer rounded ${item.isNew ? 'new-news-item' : ''}`}
                onClick={() => onNewsClick && onNewsClick(item)}
              >
                <div className="flex">
                  {item.image && (
                    <div className="mr-4 flex-shrink-0">
                      <img 
                        src={item.image} 
                        alt={item.title}
                        className="h-20 w-20 object-cover rounded"
                      />
                    </div>
                  )}
                  <div className="flex-grow">
                    <h3 className="font-medium text-lg">{item.title}</h3>
                    <div className="flex justify-between items-center mt-2">
                      <div className="text-sm text-gray-500">{item.timeAgo || item.time}</div>
                      <div className="flex items-center">
                        {item.source && (
                          <span className="text-xs bg-gray-100 text-gray-800 px-2 py-1 rounded-full mr-2">
                            {item.source}
                          </span>
                        )}
                        {item.sentiment && (
                          <span className={`text-xs px-2 py-1 rounded-full ${
                            item.sentiment === 'Bullish' ? 'bg-green-100 text-green-800' :
                            item.sentiment === 'Bearish' ? 'bg-red-100 text-red-800' :
                            'bg-gray-100 text-gray-800'
                          }`}>
                            {item.sentiment}
                          </span>
                        )}
                      </div>
                    </div>
                    {item.content && (
                      <p className="text-gray-600 mt-1 line-clamp-2 text-sm">{item.content}</p>
                    )}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="text-center p-4 text-gray-500">
              No news available at this time
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default NewsFeed;