import React, { useState, useEffect } from 'react';
import { Brain, TrendingUp, AlertTriangle, Lightbulb } from 'lucide-react';
import api from '../api';

interface FinancialInsightsProps {
  symbol?: string;
  type: 'stock' | 'market';
}

interface InsightsData {
  symbol?: string;
  price?: number;
  change?: number;
  changePercent?: number;
  insights?: string;
  analysis?: string;
  marketData?: any;
  timestamp?: string;
}

const FinancialInsights: React.FC<FinancialInsightsProps> = ({ symbol, type }) => {
  const [insights, setInsights] = useState<InsightsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchInsights = async () => {
      if (!symbol && type === 'stock') return;
      
      setLoading(true);
      setError(null);
      
      try {
        let data;
        if (type === 'stock' && symbol) {
          data = await api.getStockInsights(symbol);
        } else if (type === 'market') {
          data = await api.getMarketAnalysis();
        }
        
        setInsights(data);
      } catch (err: any) {
        setError(err.message || 'Failed to fetch insights');
        console.error('Error fetching insights:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchInsights();
  }, [symbol, type]);

  if (loading) {
    return (
      <div className="bg-white p-6 rounded shadow">
        <div className="flex items-center mb-4">
          <Brain className="w-5 h-5 text-purple-600 mr-2" />
          <h3 className="text-lg font-semibold">
            {type === 'stock' ? 'AI Financial Insights' : 'Market Analysis'}
          </h3>
        </div>
        <div className="flex justify-center items-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-purple-500"></div>
          <span className="ml-3 text-gray-600">Analyzing...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white p-6 rounded shadow">
        <div className="flex items-center mb-4">
          <AlertTriangle className="w-5 h-5 text-red-600 mr-2" />
          <h3 className="text-lg font-semibold text-red-600">Analysis Error</h3>
        </div>
        <div className="text-red-600 bg-red-50 p-4 rounded">
          <p>{error}</p>
          <p className="text-sm mt-2">Please try again later or check your API configuration.</p>
        </div>
      </div>
    );
  }

  if (!insights) {
    return null;
  }

  const formatInsights = (text: string) => {
    // Split by numbered points and format
    const parts = text.split(/(\d+\.)/);
    return parts.map((part, index) => {
      if (part.match(/^\d+\.$/)) {
        return <br key={index} />;
      }
      return part;
    });
  };

  return (
    <div className="bg-white p-6 rounded shadow">
      <div className="flex items-center mb-4">
        <Brain className="w-5 h-5 text-purple-600 mr-2" />
        <h3 className="text-lg font-semibold">
          {type === 'stock' ? 'AI Financial Insights' : 'Market Analysis'}
        </h3>
        {insights.timestamp && (
          <span className="ml-auto text-xs text-gray-500">
            {new Date(insights.timestamp).toLocaleTimeString()}
          </span>
        )}
      </div>

      {type === 'stock' && insights.symbol && (
        <div className="mb-4 p-3 bg-gray-50 rounded">
          <div className="flex justify-between items-center">
            <span className="font-medium">{insights.symbol}</span>
            <div className="text-right">
              <div className="font-bold">${insights.price?.toFixed(2)}</div>
              <div className={`text-sm ${insights.changePercent && insights.changePercent >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {insights.change && insights.change >= 0 ? '+' : ''}{insights.change?.toFixed(2)} ({insights.changePercent && insights.changePercent >= 0 ? '+' : ''}{insights.changePercent?.toFixed(2)}%)
              </div>
            </div>
          </div>
        </div>
      )}

      {type === 'market' && insights.marketData && (
        <div className="mb-4 p-3 bg-gray-50 rounded">
          <div className="flex justify-between items-center">
            <span className="font-medium">S&P 500</span>
            <div className="text-right">
              <div className="font-bold">${insights.marketData.sp500?.price?.toFixed(2)}</div>
              <div className={`text-sm ${insights.marketData.sp500?.changePercent >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {insights.marketData.sp500?.change >= 0 ? '+' : ''}{insights.marketData.sp500?.change?.toFixed(2)} ({insights.marketData.sp500?.changePercent >= 0 ? '+' : ''}{insights.marketData.sp500?.changePercent?.toFixed(2)}%)
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="prose max-w-none">
        <div className="bg-blue-50 p-4 rounded border-l-4 border-blue-400">
          <div className="flex items-start">
            <Lightbulb className="w-5 h-5 text-blue-600 mr-2 mt-0.5 flex-shrink-0" />
            <div className="text-sm text-gray-700">
              {insights.insights && formatInsights(insights.insights)}
              {insights.analysis && formatInsights(insights.analysis)}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-gray-200">
        <div className="flex items-center text-xs text-gray-500">
          <TrendingUp className="w-4 h-4 mr-1" />
          <span>Powered by Claude AI • Real-time analysis</span>
        </div>
      </div>
    </div>
  );
};

export default FinancialInsights; 