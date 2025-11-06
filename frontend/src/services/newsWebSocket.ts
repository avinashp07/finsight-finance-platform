// src/services/newsWebSocket.ts
import { useState, useEffect, useRef, useCallback } from 'react';
import { NewsItem, NewsWebSocketContextType } from '../types/newsWebSocketTypes';

// WebSocket connection states
const ReadyState = {
  CONNECTING: 0,
  OPEN: 1,
  CLOSING: 2,
  CLOSED: 3
};

/**
 * Custom hook for managing WebSocket connection to news server
 * @param {string} url - WebSocket server URL
 * @returns {NewsWebSocketContextType} WebSocket connection and methods
 */
export const useNewsWebSocket = (url = null): NewsWebSocketContextType => {
  const [status, setStatus] = useState<'connected' | 'connecting' | 'disconnected' | 'reconnecting' | 'error'>('disconnected');
  const [generalNews, setGeneralNews] = useState<NewsItem[]>([]);
  const [symbolNews, setSymbolNews] = useState<Record<string, NewsItem[]>>({});
  const [lastMessage, setLastMessage] = useState(null);
  
  const socket = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isManualClose = useRef<boolean>(false);
  
  const wsUrl = url || `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.hostname}:5001`;
  
  // Connect to WebSocket server
  const connect = useCallback(() => {
    // Clear any existing reconnect timeouts
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    
    // If already connected or connecting, don't reconnect
    if (socket.current && (socket.current.readyState === ReadyState.OPEN || socket.current.readyState === ReadyState.CONNECTING)) {
      return;
    }
    
    try {
      setStatus('connecting');
      isManualClose.current = false;
      socket.current = new WebSocket(wsUrl);
      
      socket.current.onopen = () => {
        console.log('Connected to news WebSocket server');
        setStatus('connected');
        
        // Subscribe to general news by default
        if (socket.current && socket.current.readyState === ReadyState.OPEN) {
          socket.current.send(JSON.stringify({
            action: 'subscribe',
            type: 'general'
          }));
        }
      };
      
      socket.current.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          setLastMessage(data);
          
          if (data.type === 'news') {
            if (data.category === 'general') {
              if (Array.isArray(data.data)) {
                if (data.data.length === 1) {
                  // Single new news item - add to the beginning
                  setGeneralNews(prev => [data.data[0], ...prev]);
                } else {
                  // Initial load or bulk update
                  setGeneralNews(data.data);
                }
              }
            } else if (data.category === 'symbol' && data.symbol) {
              const symbol = data.symbol;
              
              if (Array.isArray(data.data)) {
                setSymbolNews(prev => {
                  const updatedNews = { ...prev };
                  
                  if (data.data.length === 1) {
                    // Single new news item for this symbol
                    updatedNews[symbol] = [
                      data.data[0],
                      ...(prev[symbol] || [])
                    ];
                  } else {
                    // Initial load or bulk update for this symbol
                    updatedNews[symbol] = data.data;
                  }
                  
                  return updatedNews;
                });
              }
            }
          }
        } catch (error) {
          console.error('Error processing WebSocket message:', error);
        }
      };
      
      socket.current.onclose = (event) => {
        if (isManualClose.current) {
          setStatus('disconnected');
          console.log('WebSocket connection closed manually');
        } else {
          setStatus('reconnecting');
          console.log('WebSocket connection closed, attempting to reconnect...');
          
          // Attempt to reconnect after a delay
          reconnectTimeoutRef.current = setTimeout(() => {
            connect();
          }, 5000);
        }
      };
      
      socket.current.onerror = (error) => {
        console.error('WebSocket error:', error);
        setStatus('error');
      };
    } catch (error) {
      console.error('Error creating WebSocket connection:', error);
      setStatus('error');
      
      // Attempt to reconnect after a delay
      reconnectTimeoutRef.current = setTimeout(() => {
        connect();
      }, 5000);
    }
  }, [wsUrl]);
  
  // Disconnect from WebSocket server
  const disconnect = useCallback(() => {
    isManualClose.current = true;
    
    if (socket.current) {
      socket.current.close();
      socket.current = null;
    }
    
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    
    setStatus('disconnected');
  }, []);
  
  // Subscribe to a symbol's news
  const subscribeToSymbol = useCallback((symbol: string) => {
    if (!symbol) return;
    
    if (socket.current && socket.current.readyState === ReadyState.OPEN) {
      socket.current.send(JSON.stringify({
        action: 'subscribe',
        type: 'symbol',
        symbol: symbol
      }));
      console.log(`Subscribed to news for ${symbol}`);
    } else {
      console.warn('WebSocket not connected, cannot subscribe to symbol');
    }
  }, []);
  
  // Unsubscribe from a symbol's news
  const unsubscribeFromSymbol = useCallback((symbol: string) => {
    if (!symbol) return;
    
    if (socket.current && socket.current.readyState === ReadyState.OPEN) {
      socket.current.send(JSON.stringify({
        action: 'unsubscribe',
        type: 'symbol',
        symbol: symbol
      }));
      console.log(`Unsubscribed from news for ${symbol}`);
    }
  }, []);
  
  // Send heartbeat ping to keep connection alive
  const sendPing = useCallback(() => {
    if (socket.current && socket.current.readyState === ReadyState.OPEN) {
      socket.current.send(JSON.stringify({ action: 'ping' }));
    }
  }, []);
  
  // Connect to WebSocket server on component mount
  useEffect(() => {
    connect();
    
    // Set up regular ping to keep connection alive
    const pingInterval = setInterval(() => {
      sendPing();
    }, 30000); // Every 30 seconds
    
    // Clean up on unmount
    return () => {
      clearInterval(pingInterval);
      disconnect();
    };
  }, [connect, disconnect, sendPing]);
  
  return {
    status,
    generalNews,
    symbolNews,
    lastMessage,
    subscribeToSymbol,
    unsubscribeFromSymbol,
    connect,
    disconnect
  };
};

export default useNewsWebSocket;