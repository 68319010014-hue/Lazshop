import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ProductCard from '../components/ProductCard';
import { useShop } from '../context/ShopContext';
import { PRODUCT_CATEGORIES } from '../services/productService';

const SORT_OPTIONS = [
  { key: 'default', label: 'ค่าเริ่มต้น' },
  { key: 'price_asc', label: 'ราคาต่ำไปสูง' },
  { key: 'price_desc', label: 'ราคาสูงไปต่ำ' },
];

export default function HomeScreen({ onSelectProduct }) {
  const { products, productsLoading, productsError, refreshProducts } =
    useShop();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ทั้งหมด');
  const [sortBy, setSortBy] = useState('default');

  const categories = ['ทั้งหมด', ...PRODUCT_CATEGORIES];

  const filteredProducts = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();

    const filtered = products.filter((item) => {
      const matchesCategory =
        selectedCategory === 'ทั้งหมด' || item.category === selectedCategory;

      if (!matchesCategory) return false;
      if (!keyword) return true;

      const nameMatch = (item.name || '').toLowerCase().includes(keyword);
      const descMatch = (item.description || '')
        .toLowerCase()
        .includes(keyword);
      const catMatch = (item.category || '').toLowerCase().includes(keyword);
      return nameMatch || descMatch || catMatch;
    });

    if (sortBy === 'price_asc') {
      return [...filtered].sort((a, b) => (a.price || 0) - (b.price || 0));
    }
    if (sortBy === 'price_desc') {
      return [...filtered].sort((a, b) => (b.price || 0) - (a.price || 0));
    }
    return filtered;
  }, [products, searchQuery, selectedCategory, sortBy]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Lazada-inspired Navy & Orange Header */}
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.brandTitleGroup}>
            <Ionicons name="bag-handle" size={22} color="#F57224" />
            <Text style={styles.brand}>LazShop</Text>
          </View>
          <Text style={styles.tagline}>ช้อปคุ้ม ส่งไว มั่นใจได้</Text>
        </View>

        <View style={styles.searchBar}>
          <Ionicons name="search" size={18} color="#888888" />
          <TextInput
            style={styles.searchInput}
            placeholder="ค้นหาสินค้า, หมวดหมู่..."
            placeholderTextColor="#999999"
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
          />
          {searchQuery ? (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close-circle" size={18} color="#AAAAAA" />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Category Filter Bar */}
      <View style={styles.filterSection}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}
        >
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.categoryChip, active && styles.categoryChipActive]}
                onPress={() => setSelectedCategory(cat)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.categoryText,
                    active && styles.categoryTextActive,
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Price Sort Bar */}
        <View style={styles.sortRow}>
          <View style={styles.sortLabelGroup}>
            <Ionicons name="swap-vertical" size={14} color="#0F146D" />
            <Text style={styles.sortLabel}>เรียงตาม:</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {SORT_OPTIONS.map((option) => {
              const active = sortBy === option.key;
              return (
                <TouchableOpacity
                  key={option.key}
                  style={[styles.sortPill, active && styles.sortPillActive]}
                  onPress={() => setSortBy(option.key)}
                >
                  <Text
                    style={[
                      styles.sortPillText,
                      active && styles.sortPillTextActive,
                    ]}
                  >
                    {option.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </View>

      {/* Product Grid */}
      {productsLoading && products.length === 0 ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#F57224" />
          <Text style={styles.stateText}>กำลังโหลดสินค้า...</Text>
        </View>
      ) : productsError && products.length === 0 ? (
        <View style={styles.centerState}>
          <Ionicons name="cloud-offline-outline" size={48} color="#D32F2F" />
          <Text style={styles.stateText}>{productsError}</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={refreshProducts}
          >
            <Text style={styles.retryButtonText}>ลองใหม่อีกครั้ง</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={filteredProducts}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={styles.columnWrapper}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={productsLoading}
              onRefresh={refreshProducts}
              colors={['#F57224']}
              tintColor="#F57224"
            />
          }
          renderItem={({ item }) => (
            <View style={styles.cardWrapper}>
              <ProductCard
                product={item}
                onPress={() => onSelectProduct(item)}
              />
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="search-outline" size={48} color="#CCCCCC" />
              <Text style={styles.emptyTitle}>ไม่พบสินค้าที่ค้นหา</Text>
              <Text style={styles.emptySubtitle}>
                ลองเปลี่ยนคำค้นหาหรือเลือกหมวดหมู่อื่น
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F5F6FA',
  },
  header: {
    backgroundColor: '#0F146D',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 14,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  brandTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brand: {
    fontSize: 21,
    fontWeight: '800',
    color: '#FFFFFF',
    marginLeft: 6,
  },
  tagline: {
    fontSize: 12,
    color: '#FFD1B3',
    fontWeight: '500',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#222222',
    marginLeft: 8,
  },
  filterSection: {
    backgroundColor: '#FFFFFF',
    paddingTop: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#EAEAEA',
  },
  categoryScroll: {
    paddingHorizontal: 14,
    paddingBottom: 8,
  },
  categoryChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 18,
    backgroundColor: '#F2F3F7',
    marginRight: 8,
  },
  categoryChipActive: {
    backgroundColor: '#F57224',
  },
  categoryText: {
    fontSize: 13,
    color: '#555555',
    fontWeight: '600',
  },
  categoryTextActive: {
    color: '#FFFFFF',
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: 4,
  },
  sortLabelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 8,
  },
  sortLabel: {
    fontSize: 12,
    color: '#0F146D',
    fontWeight: '700',
    marginLeft: 4,
  },
  sortPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    marginRight: 6,
    backgroundColor: '#FFFFFF',
  },
  sortPillActive: {
    borderColor: '#0F146D',
    backgroundColor: '#EEF0FF',
  },
  sortPillText: {
    fontSize: 12,
    color: '#666666',
  },
  sortPillTextActive: {
    color: '#0F146D',
    fontWeight: '700',
  },
  listContent: {
    padding: 12,
    paddingBottom: 24,
  },
  columnWrapper: {
    justifyContent: 'space-between',
  },
  cardWrapper: {
    width: '48.5%',
  },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  stateText: {
    marginTop: 12,
    fontSize: 14,
    color: '#555555',
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 14,
    backgroundColor: '#F57224',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#555555',
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#888888',
    marginTop: 4,
  },
});
