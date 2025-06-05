// Service for fetching supplement-related news from NewsAPI.ai and storing locally
import AsyncStorage from '@react-native-async-storage/async-storage';

const NEWS_API_TOKEN = 'cc459b6c308e4bfb972101510ab52e99';
const NEWS_API_BASE_URL = 'https://newsapi.org/v2/everything';

// Storage keys for AsyncStorage
const STORAGE_KEYS = {
  RESEARCH_ARTICLES: '@supplemate_research_articles',
  LAST_UPDATE: '@supplemate_last_update',
  METADATA: '@supplemate_metadata'
};

// Enhanced keywords with more specific supplement terms
const SUPPLEMENT_KEYWORDS = [
  'supplement',
  'vitamin',
  'mineral',
  'nutrition',
  'dietary supplement',
  'health research',
  'clinical study',
  'nutritional study',
  'omega-3',
  'probiotics',
  'antioxidant',
  'herbal supplement',
  'medical research',
  'health benefits',
  'multivitamin',
  'fish oil',
  'vitamin D',
  'vitamin C',
  'calcium',
  'magnesium',
  'zinc',
  'iron deficiency',
  'B12',
  'folate',
  'biotin',
  'coenzyme Q10',
  'turmeric',
  'ginseng',
  'echinacea',
  'protein powder',
  'creatine',
  'meal replacement'
];

export interface NewsArticle {
  id: string;
  title: string;
  body: string;
  url: string;
  source: {
    title: string;
  };
  dateTime: string;
  image?: string;
}

export interface StoredResearchEntry {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  published_date: string;
  created_at: string;
}

interface LocalMetadata {
  total_articles: number;
  last_updated: string | null;
}

class NewsService {
  async fetchSupplementNews(): Promise<NewsArticle[]> {
    try {
      // Use simple, effective keywords that work well with NewsAPI
      const keywords = [
        'supplement',
        'vitamin',
        'nutrition',
        'probiotics', 
        'omega-3',
        'multivitamin',
        'dietary supplement',
        'vitamin D',
        'protein powder',
        'herbal supplement'
      ];
      
      const allArticles: any[] = [];
      const today = new Date();
      const lastMonth = new Date(today);
      lastMonth.setMonth(today.getMonth() - 1);
      const fromDate = lastMonth.toISOString().split('T')[0];

      for (const keyword of keywords) {
        try {
          // Use simple query format like your example URL
          const url = `${NEWS_API_BASE_URL}?q=${encodeURIComponent(keyword)}&from=${fromDate}&sortBy=popularity&apiKey=${NEWS_API_TOKEN}`;

          console.log(`Fetching articles for keyword: ${keyword}`);
          const response = await fetch(url, {
            method: 'GET',
          });

          if (!response.ok) {
            console.warn(`NewsAPI request failed for keyword "${keyword}": ${response.status} - ${response.statusText}`);
            continue;
          }

          const data = await response.json();
          console.log(`Found ${data.articles?.length || 0} articles for "${keyword}"`);

          if (data.articles && Array.isArray(data.articles)) {
            // More strict filtering to ensure articles are truly supplement/health related
            const relevantArticles = data.articles.filter((article: any) => {
              if (!article || !article.title) return false;
              
              const title = article.title.toLowerCase();
              const description = (article.description || '').toLowerCase();
              const content = `${title} ${description}`;
              
              // Must contain at least one primary health/supplement term
              const primaryTerms = [
                'supplement', 'vitamin', 'mineral', 'nutrition', 'probiotic',
                'omega', 'protein', 'calcium', 'magnesium', 'zinc', 'iron',
                'multivitamin', 'dietary', 'herbal', 'antioxidant', 'nutrient'
              ];
              
              // And should contain health-related context terms
              const contextTerms = [
                'health', 'study', 'research', 'clinical', 'trial', 'benefit',
                'medical', 'wellness', 'doctor', 'patient', 'diet', 'fitness'
              ];
              
              const hasPrimaryTerm = primaryTerms.some(term => content.includes(term));
              const hasContextTerm = contextTerms.some(term => content.includes(term));
              
              return hasPrimaryTerm && (hasContextTerm || content.includes('supplement') || content.includes('vitamin'));
            });
            
            console.log(`Filtered to ${relevantArticles.length} relevant articles for "${keyword}"`);
            allArticles.push(...relevantArticles);
          }

          // Add delay between requests to avoid rate limiting
          await new Promise(resolve => setTimeout(resolve, 800));
        } catch (error) {
          console.warn(`Error fetching articles for keyword "${keyword}":`, error);
        }
      }

      // Remove duplicates based on URL
      const uniqueArticles = allArticles.filter((article, index, self) => 
        index === self.findIndex(a => a.url === article.url)
      );

      // Sort by publish date (most recent first)
      const sortedArticles = uniqueArticles.sort((a, b) => 
        new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime()
      );

      // Map the articles to the required format
      return sortedArticles.map((article: any) => ({
        id: article.url || `article-${Date.now()}-${Math.random()}`,
        title: article.title || 'Untitled Article',
        body: article.description || '',
        url: article.url || '',
        source: {
          title: article.source?.name || 'Unknown Source'
        },
        dateTime: article.publishedAt || new Date().toISOString(),
        image: article.urlToImage || null
      }));
    } catch (error) {
      console.error('Error fetching supplement news:', error);
      throw error;
    }
  }

  async getStoredResearchEntries(): Promise<StoredResearchEntry[]> {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEYS.RESEARCH_ARTICLES);
      if (!stored) return [];
      
      const articles: StoredResearchEntry[] = JSON.parse(stored);
      return articles.sort((a, b) => new Date(b.published_date).getTime() - new Date(a.published_date).getTime());
    } catch (error) {
      console.error('Error getting stored research entries:', error);
      return [];
    }
  }

  async saveResearchEntries(articles: NewsArticle[]): Promise<StoredResearchEntry[]> {
    try {
      const entriesToSave: StoredResearchEntry[] = articles.map(article => ({
        id: article.id,
        title: article.title,
        summary: this.extractSummary(article.body),
        url: article.url,
        source: article.source.title,
        published_date: article.dateTime,
        created_at: new Date().toISOString()
      }));

      // Store articles in AsyncStorage
      await AsyncStorage.setItem(STORAGE_KEYS.RESEARCH_ARTICLES, JSON.stringify(entriesToSave));
      
      // Update metadata
      const metadata: LocalMetadata = {
        total_articles: entriesToSave.length,
        last_updated: new Date().toISOString()
      };
      await AsyncStorage.setItem(STORAGE_KEYS.METADATA, JSON.stringify(metadata));
      await AsyncStorage.setItem(STORAGE_KEYS.LAST_UPDATE, new Date().toISOString());

      return entriesToSave;
    } catch (error) {
      console.error('Error saving research entries:', error);
      throw error;
    }
  }

  async getMetadata(): Promise<LocalMetadata> {
    try {
      const stored = await AsyncStorage.getItem(STORAGE_KEYS.METADATA);
      if (!stored) return { total_articles: 0, last_updated: null };
      
      return JSON.parse(stored);
    } catch (error) {
      console.error('Error getting metadata:', error);
      return { total_articles: 0, last_updated: null };
    }
  }

  async getLastUpdateDate(): Promise<string | null> {
    try {
      const lastUpdate = await AsyncStorage.getItem(STORAGE_KEYS.LAST_UPDATE);
      return lastUpdate;
    } catch (error) {
      console.error('Error getting last update date:', error);
      return null;
    }
  }

  async shouldRefreshNews(): Promise<boolean> {
    try {
      const lastUpdate = await this.getLastUpdateDate();
      if (!lastUpdate) return true;

      const lastUpdateDate = new Date(lastUpdate);
      const now = new Date();
      const diffInHours = (now.getTime() - lastUpdateDate.getTime()) / (1000 * 60 * 60);
      
      return diffInHours >= 24;
    } catch (error) {
      console.error('Error checking if news should refresh:', error);
      return true;
    }
  }

  async cleanupOldArticles(): Promise<void> {
    // For local storage, we'll keep all articles and let AsyncStorage handle storage limits
    // If needed, we could implement a cleanup that keeps only the latest N articles
    console.log('Cleanup not needed for local storage implementation');
  }

  async refreshResearchEntries(): Promise<StoredResearchEntry[]> {
    try {
      const shouldRefresh = await this.shouldRefreshNews();
      
      if (!shouldRefresh) {
        return await this.getStoredResearchEntries();
      }

      console.log('Fetching fresh research articles from NewsAPI...');
      const freshArticles = await this.fetchSupplementNews();
      return await this.saveResearchEntries(freshArticles);
    } catch (error) {
      console.error('Error refreshing research entries:', error);
      return await this.getStoredResearchEntries();
    }
  }

  private extractSummary(body: string): string {
    if (!body) return '';
    
    const cleanText = body.replace(/<[^>]*>/g, '').trim();
    return cleanText.length > 200 ? cleanText.substring(0, 200) + '...' : cleanText;
  }

  async getLatestResearchEntries(count: number = 5): Promise<StoredResearchEntry[]> {
    try {
      let allEntries = await this.getStoredResearchEntries();
      
      if (allEntries.length === 0 || await this.shouldRefreshNews()) {
        console.log('Auto-refreshing research entries (daily refresh or first time)');
        allEntries = await this.refreshResearchEntries();
      }
      
      return allEntries.slice(0, count);
    } catch (error) {
      console.error('Error getting latest research entries:', error);
      return [];
    }
  }

  async getStoredLatestResearchEntries(count: number = 5): Promise<StoredResearchEntry[]> {
    try {
      const allEntries = await this.getStoredResearchEntries();
      return allEntries.slice(0, count);
    } catch (error) {
      console.error('Error getting stored latest research entries:', error);
      return [];
    }
  }

  async checkAndRefreshIfNeeded(): Promise<void> {
    try {
      const shouldRefresh = await this.shouldRefreshNews();
      if (shouldRefresh) {
        console.log('Background daily refresh triggered');
        await this.refreshResearchEntries();
      }
    } catch (error) {
      console.error('Background refresh failed:', error);
    }
  }

  async forceRefreshResearchEntries(): Promise<StoredResearchEntry[]> {
    try {
      console.log('Force refreshing research articles from NewsAPI...');
      const freshArticles = await this.fetchSupplementNews();
      return await this.saveResearchEntries(freshArticles);
    } catch (error) {
      console.error('Error force refreshing research entries:', error);
      // Fallback to stored entries if refresh fails
      return await this.getStoredLatestResearchEntries(5);
    }
  }

  async clearAllStoredData(): Promise<void> {
    try {
      await AsyncStorage.multiRemove([
        STORAGE_KEYS.RESEARCH_ARTICLES,
        STORAGE_KEYS.LAST_UPDATE,
        STORAGE_KEYS.METADATA
      ]);
      console.log('All stored research data cleared');
    } catch (error) {
      console.error('Error clearing stored data:', error);
    }
  }

  async getStoredArticlesCount(): Promise<number> {
    try {
      const metadata = await this.getMetadata();
      return metadata.total_articles;
    } catch (error) {
      console.error('Error getting stored articles count:', error);
      return 0;
    }
  }

  async testFetchNews(): Promise<void> {
    try {
      console.log('Testing news fetch with debug logging...');
      const articles = await this.fetchSupplementNews();
      console.log(`Fetched ${articles.length} supplement-related articles`);
      
      // Log first few article titles for verification
      articles.slice(0, 5).forEach((article, index) => {
        console.log(`${index + 1}. ${article.title}`);
        console.log(`   Source: ${article.source.title}`);
        console.log(`   URL: ${article.url}`);
        console.log('---');
      });
    } catch (error) {
      console.error('Test fetch failed:', error);
    }
  }

  async fetchSupplementSpecificNews(supplementNames: string[]): Promise<NewsArticle[]> {
    try {
      if (!supplementNames || supplementNames.length === 0) {
        console.log('No supplement names provided for specific news search');
        return [];
      }

      console.log('Fetching supplement-specific news for:', supplementNames);
      
      const allArticles: any[] = [];
      const today = new Date();
      const lastMonth = new Date(today);
      lastMonth.setMonth(today.getMonth() - 1);
      const fromDate = lastMonth.toISOString().split('T')[0];

      // Use supplement names as search keywords
      for (const supplementName of supplementNames.slice(0, 5)) { // Limit to 5 supplements to avoid rate limiting
        try {
          // Clean supplement name for better search results
          const cleanedName = supplementName.toLowerCase()
            .replace(/[^\w\s]/g, '') // Remove special characters
            .trim();
          
          if (!cleanedName) continue;

          const searchQuery = `${cleanedName} supplement OR ${cleanedName} study OR ${cleanedName} research`;
          const url = `${NEWS_API_BASE_URL}?q=${encodeURIComponent(searchQuery)}&from=${fromDate}&sortBy=relevancy&apiKey=${NEWS_API_TOKEN}`;

          console.log(`Fetching articles for supplement: ${supplementName}`);
          const response = await fetch(url, {
            method: 'GET',
          });

          if (!response.ok) {
            console.warn(`NewsAPI request failed for supplement "${supplementName}": ${response.status} - ${response.statusText}`);
            continue;
          }

          const data = await response.json();
          console.log(`Found ${data.articles?.length || 0} articles for "${supplementName}"`);

          if (data.articles && Array.isArray(data.articles)) {
            // Filter for supplement/health relevance
            const relevantArticles = data.articles.filter((article: any) => {
              if (!article || !article.title) return false;
              
              const title = article.title.toLowerCase();
              const description = (article.description || '').toLowerCase();
              const content = `${title} ${description}`;
              
              // Must contain the supplement name or related health terms
              const hasSupplementName = content.includes(cleanedName);
              const hasHealthTerms = ['health', 'study', 'research', 'benefit', 'supplement', 'vitamin', 'nutrition'].some(term => 
                content.includes(term)
              );
              
              return hasSupplementName || (hasHealthTerms && content.includes('supplement'));
            });
            
            console.log(`Filtered to ${relevantArticles.length} relevant articles for "${supplementName}"`);
            allArticles.push(...relevantArticles);
          }

          // Add delay between requests to avoid rate limiting
          await new Promise(resolve => setTimeout(resolve, 1000));
        } catch (error) {
          console.warn(`Error fetching articles for supplement "${supplementName}":`, error);
        }
      }

      // Remove duplicates based on URL
      const uniqueArticles = allArticles.filter((article, index, self) => 
        index === self.findIndex(a => a.url === article.url)
      );

      // Sort by publish date (most recent first)
      const sortedArticles = uniqueArticles.sort((a, b) => 
        new Date(b.publishedAt || 0).getTime() - new Date(a.publishedAt || 0).getTime()
      );

      // Map to required format and limit to 3 articles
      return sortedArticles.slice(0, 3).map((article: any) => ({
        id: article.url || `supplement-article-${Date.now()}-${Math.random()}`,
        title: article.title || 'Untitled Article',
        body: article.description || '',
        url: article.url || '',
        source: {
          title: article.source?.name || 'Unknown Source'
        },
        dateTime: article.publishedAt || new Date().toISOString(),
        image: article.urlToImage || null
      }));
    } catch (error) {
      console.error('Error fetching supplement-specific news:', error);
      return [];
    }
  }
}

export const newsService = new NewsService();
