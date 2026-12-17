import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import SafeImage from '../../components/SafeImage';
import { useShop } from '../../context/ShopContext';

export default function AdminProductsScreen() {
  const { products, productsLoading, deleteProduct, refreshProducts } =
    useShop();
  const [searchQuery, setSearchQuery] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (item) =>
        (item.name || '').toLowerCase().includes(q) ||
        (item.sellerName || '').toLowerCase().includes(q) ||
        (item.category || '').toLowerCase().includes(q)
    );
  }, [products, searchQuery]);

  const handleConfirmDelete = (product) => {
    Alert.alert(
      'ยืนยันการลบสินค้า (Admin)',
      `ต้องการลบสินค้า "${product.name}" ออกจากระบบถาวรใช่หรือไม่?`,
      [
        { text: 'ยกเลิก', style: 'cancel' },
        {
          text: 'ลบสินค้า',
          style: 'destructive',
          onPress: async () => {
            setDeletingId(product.id);
            try {
              const res = await deleteProduct(product.id);
              if (res?.success) {
                Alert.alert('ลบสำเร็จ', 'ลบสินค้าออกจากระบบเรียบร้อยแล้ว');
              } else {
                Alert.alert(
                  'เกิดข้อผิดพลาด',
                  res?.message || 'ไม่สามารถลบสินค้าได้'
                );
              }
            } finally {
              setDeletingId(null);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>จัดการสินค้าทั้งหมด (Admin)</Text>
          <Text style={styles.headerSubtitle}>
            สินค้าในระบบทั้งหมด ({products.length} รายการ)
          </Text>
        </View>
        <TouchableOpacity
          style={styles.refreshBtn}
          onPress={refreshProducts}
          activeOpacity={0.8}
        >
          <Ionicons name="refresh" size={18} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <View style={styles.searchBox}>
        <Ionicons name="search-outline" size={18} color="#888888" />
        <TextInput
          style={styles.searchInput}
          placeholder="ค้นหาชื่อสินค้า, ร้านค้า หรือหมวดหมู่..."
          placeholderTextColor="#999999"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery ? (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color="#999999" />
          </TouchableOpacity>
        ) : null}
      </View>

      {productsLoading && products.length === 0 ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#0F146D" />
        </View>
      ) : (
        <FlatList
          data={filteredProducts}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const isDeleting = deletingId === item.id;
            return (
              <View style={styles.card}>
                <SafeImage source={item.imageUrl} style={styles.productImage} />

                <View style={styles.infoCol}>
                  <Text style={styles.shopTag} numberOfLines={1}>
                    ร้าน: {item.sellerName || 'LazShop Official'} •{' '}
                    {item.category}
                  </Text>
                  <Text style={styles.productName} numberOfLines={2}>
                    {item.name}
                  </Text>
                  <View style={styles.metaRow}>
                    <Text style={styles.priceText}>
                      ฿{Number(item.price || 0).toLocaleString('th-TH')}
                    </Text>
                    <Text style={styles.stockText}>
                      คงเหลือ {Number(item.stock ?? 0)} ชิ้น
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.deleteBtn}
                  onPress={() => handleConfirmDelete(item)}
                  disabled={isDeleting}
                  activeOpacity={0.8}
                >
                  {isDeleting ? (
                    <ActivityIndicator size="small" color="#D32F2F" />
                  ) : (
                    <>
                      <Ionicons name="trash-outline" size={18} color="#D32F2F" />
                      <Text style={styles.deleteBtnText}>ลบ</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="cube-outline" size={54} color="#CCCCCC" />
              <Text style={styles.emptyTitle}>ไม่พบรายการสินค้า</Text>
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
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#D0D5FF',
    marginTop: 2,
  },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 14,
    marginTop: 12,
    marginBottom: 4,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E5F0',
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
    color: '#222222',
  },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 14,
    paddingBottom: 24,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
  },
  productImage: {
    width: 72,
    height: 72,
    borderRadius: 8,
  },
  infoCol: {
    flex: 1,
    marginLeft: 12,
  },
  shopTag: {
    fontSize: 11,
    fontWeight: '600',
    color: '#0F146D',
  },
  productName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#222222',
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    gap: 10,
  },
  priceText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#F57224',
  },
  stockText: {
    fontSize: 12,
    color: '#666666',
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FDECEA',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    marginLeft: 8,
    gap: 4,
  },
  deleteBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#D32F2F',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#666666',
    marginTop: 10,
  },
});