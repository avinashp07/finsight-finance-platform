export interface NewsItem {
    id: string;
    title: string;
    time: string;
    timeAgo?: string;
    content: string;
    url?: string;
    source?: string;
    sentiment?: string;
    relatedSymbols?: string[];
    image?: string;
    isNew?: boolean;
  }
  
  export interface NewsWebSocketContextType {
    status: 'connected' | 'connecting' | 'disconnected' | 'reconnecting' | 'error';
    generalNews: NewsItem[];
    symbolNews: Record<string, NewsItem[]>;
    lastMessage: any;
    subscribeToSymbol: (symbol: string) => void;
    unsubscribeFromSymbol: (symbol: string) => void;
    connect: () => void;
    disconnect: () => void;
  }