// App.tsx
import React, { useState, useEffect, createContext } from 'react';
import YahooFinanceClone from './components/YahooFinanceClone';
import { useNewsWebSocket } from './services/newsWebSocket';
import { NewsWebSocketContextType } from './types/newsWebSocketTypes';
import api from './api';
import './App.css';

// Define the API status state interface with proper typing
interface ApiStatusState {
  isChecking: boolean;
  isConnected: boolean;
  error: string | null; // Allow both string and null for error
}

// Create context for WebSocket news with proper typing
export const NewsWebSocketContext = createContext<NewsWebSocketContextType>({
  status: 'disconnected',
  generalNews: [],
  symbolNews: {},
  lastMessage: null,
  subscribeToSymbol: () => {},
  unsubscribeFromSymbol: () => {},
  connect: () => {},
  disconnect: () => {}
});

function App() {
  const [apiStatus, setApiStatus] = useState<ApiStatusState>({
    isChecking: true,
    isConnected: false,
    error: null
  });

  // Initialize the WebSocket news service
  const newsWebSocket = useNewsWebSocket();

  useEffect(() => {
    const checkApiConnection = async () => {
      try {
        await api.checkHealth();
        setApiStatus({
          isChecking: false,
          isConnected: true,
          error: null
        });
      } catch (error) {
        console.error("Failed to connect to API:", error);
        setApiStatus({
          isChecking: false,
          isConnected: false,
          error: "Could not connect to the API server. Please make sure the backend is running."
        });
      }
    };

    checkApiConnection();
  }, []);

  if (apiStatus.isChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-purple-500 mx-auto mb-4"></div>
          <p className="text-gray-700">Connecting to server...</p>
        </div>
      </div>
    );
  }

  if (!apiStatus.isConnected) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="bg-white p-8 rounded-lg shadow-md max-w-md w-full">
          <div className="text-red-500 text-4xl mb-4 text-center">⚠️</div>
          <h1 className="text-2xl font-bold text-center mb-4">Connection Error</h1>
          <p className="text-gray-700 mb-6">
            {apiStatus.error || "Could not connect to the API server. Please make sure the backend is running."}
          </p>
          <div className="bg-gray-100 p-4 rounded mb-6">
            <h2 className="font-bold mb-2">To fix this:</h2>
            <ol className="list-decimal pl-5 space-y-2">
              <li>Make sure the backend server is running on port 5001</li>
              <li>Check if you've installed all dependencies (ws and uuid)</li>
              <li>Verify that the .env file is set up correctly with your FINNHUB_API_KEY</li>
              <li>Check the console for more detailed error messages</li>
            </ol>
          </div>
          <button 
            onClick={() => setApiStatus({ ...apiStatus, isChecking: true })}
            className="w-full bg-purple-600 text-white py-2 px-4 rounded hover:bg-purple-700"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  return (
    <NewsWebSocketContext.Provider value={newsWebSocket}>
      <div className="App">
        <div className="fixed bottom-4 right-4 z-50">
          <div className={`rounded-full px-3 py-1 text-sm font-medium shadow-md 
            ${newsWebSocket.status === 'connected' 
              ? 'bg-green-100 text-green-800 border border-green-200' 
              : newsWebSocket.status === 'connecting' || newsWebSocket.status === 'reconnecting'
              ? 'bg-yellow-100 text-yellow-800 border border-yellow-200'
              : 'bg-red-100 text-red-800 border border-red-200'
            }`}>
            {newsWebSocket.status === 'connected' 
              ? '🟢 Live News' 
              : newsWebSocket.status === 'connecting' 
              ? '🟡 Connecting...'
              : newsWebSocket.status === 'reconnecting'
              ? '🟡 Reconnecting...'
              : '🔴 Offline'}
          </div>
        </div>
        <YahooFinanceClone />
      </div>
    </NewsWebSocketContext.Provider>
  );
}

export default App;