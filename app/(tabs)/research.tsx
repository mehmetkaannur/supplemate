import { ThemedText } from '@/components/ThemedText';
import { Colors } from '@/constants/Colors';
import { Config } from '@/constants/Config';
import { useColorScheme } from '@/hooks/useColorScheme';
import { NewsArticle, newsService } from '@/services/newsService';
import { useFocusEffect } from '@react-navigation/native';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  RefreshControl,
  StyleSheet,
  TouchableOpacity,
  View
} from 'react-native';

interface ArticleWithViews extends NewsArticle {
  viewCount: number;
}

export default function ResearchScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const [articlesWithViews, setArticlesWithViews] = useState<ArticleWithViews[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchArticles = async (showRefreshing = false) => {
    try {
      if (showRefreshing) {
        setIsRefreshing(true);
      } else {
        setLoading(true);
      }

      const fetchedArticles = await newsService.fetchSupplementNews();
      
      // Add random view counts and sort by views
      const articlesWithRandomViews = fetchedArticles.slice(0, 5).map(article => ({
        ...article,
        viewCount: Math.floor(Math.random() * 1000) // Random number between 0-999
      }));

      // Sort by view count (highest first)
      const sortedArticles = articlesWithRandomViews.sort((a, b) => b.viewCount - a.viewCount);
      setArticlesWithViews(sortedArticles);
    } catch (err) {
      setError('Failed to fetch articles. Please try again later.');
      console.error(err);
      Alert.alert(
        'Error',
        'Failed to load research articles. Please check your internet connection and try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  const handleManualRefresh = async () => {
    fetchArticles(true);
  };

  const handleArticlePress = async (url: string, articleId: string) => {
    try {
      // Increment view count and resort
      setArticlesWithViews(prevArticles => {
        const updatedArticles = prevArticles.map(article => {
          if (article.id === articleId) {
            return {
              ...article,
              viewCount: article.viewCount + 1
            };
          }
          return article;
        });
        return updatedArticles.sort((a, b) => b.viewCount - a.viewCount);
      });

      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert('Error', 'Unable to open the article link');
      }
    } catch (error) {
      console.error('Error opening article:', error);
      Alert.alert('Error', 'Failed to open the article');
    }
  };

  // Load data when screen comes into focus
  useFocusEffect(
    React.useCallback(() => {
      fetchArticles();
    }, [])
  );

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.header}>
          <ThemedText type="title" style={[styles.appName, { color: colors.primary }]}>
            {Config.APP_NAME}
          </ThemedText>
        </View>
        
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <ThemedText style={[styles.loadingText, { color: colors.text }]}>
            Loading latest research...
          </ThemedText>
        </View>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centeredContainer}>
        <ThemedText style={styles.errorText}>{error}</ThemedText>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <ThemedText type="title" style={[styles.appName, { color: colors.primary }]}>
          {Config.APP_NAME}
        </ThemedText>
      </View>
      
      <FlatList
        data={articlesWithViews}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TouchableOpacity 
            style={[
              styles.articleBubble, 
              { 
                backgroundColor: colors.cardBackground,
                shadowColor: colorScheme === 'dark' ? 'rgba(255,255,255,0.25)' : '#000',
                borderColor: colorScheme === 'dark' ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.12)',
              }
            ]}
            onPress={() => handleArticlePress(item.url, item.id)}
            activeOpacity={0.7}
          >
            <View style={[
              styles.articleInner,
              {
                backgroundColor: colorScheme === 'dark' 
                  ? 'rgba(255,255,255,0.02)' 
                  : 'rgba(255,255,255,0.6)',
                borderColor: colorScheme === 'dark' 
                  ? 'rgba(255,255,255,0.05)' 
                  : 'rgba(0,0,0,0.03)',
              }
            ]}>
              <ThemedText style={[styles.articleTitle, { color: colors.text }]} numberOfLines={2}>
                {item.title}
              </ThemedText>
              <ThemedText style={[styles.articleSource, { color: colors.tint }]}>
                {item.source.title}
              </ThemedText>
              <ThemedText style={[styles.articleDate, { color: colors.tabIconDefault }]}>
                {new Date(item.dateTime).toLocaleDateString()}
              </ThemedText>
              <ThemedText style={[styles.viewCount, { color: colors.tabIconDefault }]}>
                Views: {item.viewCount}
              </ThemedText>
              <ThemedText style={[styles.tapHint, { color: colors.tabIconDefault }]}>
                Tap to read full article
              </ThemedText>
            </View>
          </TouchableOpacity>
        )}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleManualRefresh}
            tintColor={colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
    alignItems: 'center',
  },
  appName: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  articleBubble: {
    padding: 20,
    marginVertical: 16,
    marginHorizontal: 4,
    borderRadius: 20,
    shadowOffset: {
      width: 0,
      height: 6,
    },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
    borderWidth: 1.5,
    // Add subtle inner shadow effect with overlapping elements
    position: 'relative',
  },
  articleInner: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 8,
    // Add subtle inner shadow effect
    shadowOffset: {
      width: 0,
      height: -2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  articleTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
    lineHeight: 24,
  },
  articleSource: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  articleDate: {
    fontSize: 12,
    marginBottom: 8,
  },
  tapHint: {
    fontSize: 11,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
  },
  centeredContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    color: 'red',
    fontSize: 16,
  },
  viewCount: {
    fontSize: 12,
    marginTop: 4,
    textAlign: 'right',
  },
});
