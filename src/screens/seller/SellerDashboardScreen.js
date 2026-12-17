import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useShop } from '../../context/ShopContext';
import { subscribeSellerOrders } from '../../services/orderService';
import { subscribeSellerProducts } from '../../services/productService';

export default function SellerDashboardScreen({ onSwitchToBuyer }) {
  const { user } = useShop();
  const [sellerProducts, setSellerProducts] = useState([]);
  const [sellerOrders, setSellerOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.uid) {
      setLoading(false);
      return;
    }

    let isMounted = true;
    let productsLoaded = false;
    let ordersLoaded = false;

    // ตัดตัวหมุนโหลดอัตโนมัติภายใน 2.5 วินาที ป้องกันหน้าจอค้างหากเน็ตหรือ Firestore ช้า
    const fallbackTimer = setTimeout(() => {
      if (isMounted) setLoading(false);
    }, 2500);

    const checkDone = () => {
      if (isMounted && productsLoaded && ordersLoaded) {
        clearTimeout(fallbackTimer);
        setLoading(false);
      }
    };

    const unsubProducts = subscribeSellerProducts(
      user.uid,
      (list) => {
        if (!isMounted) return;
        setSellerProducts(list);
        productsLoaded = true;
        checkDone();
      },
      () => {
        productsLoaded = true;
        checkDone();
      }
    );

    const unsubOrders = subscribeSellerOrders(
      user.uid,
      (list) => {
        if (!isMounted) return;
        setSellerOrders(list);
        ordersLoaded = true;
        checkDone();
      },
      () => {
        ordersLoaded = true;
        checkDone();
      }
    );

    return () => {
      isMounted = false;
      clearTimeout(fallbackTimer);
      unsubProducts();
      unsubOrders();
    };
  }, [user?.uid]);

  const metrics = useMemo(() => {
    let totalRevenue = 0;
    let totalItemsSold = 0;

    sellerOrders.forEach((order) => {
      const items = Array.isArray(order.items) ? order.items : [];
      const matchingItems = items.filter(
        (item) => item.sellerId === user?.uid
      );

      if (matchingItems.length > 0) {
        matchingItems.forEach((item) => {
          const qty = Number(item.quantity || 0);
          const price = Number(item.price || 0);
          totalItemsSold += qty;
          totalRevenue += price * qty;
        });
      } else if (order.sellerId === user?.uid) {
        totalRevenue += Number(order.totalAmount ?? order.totalPrice ?? 0);
        items.forEach((item) => {
          totalItemsSold += Number(item.quantity || 0);
        });
      }
    });

    const lowStockCount = sellerProducts.filter(
      (p) => Number(p.stock ?? 0) > 0 && Number(p.stock ?? 0) <= 5
    ).length;
    const outOfStockCount = sellerProducts.filter(
      (p) => Number(p.stock ?? 0) <= 0
    ).length;

    return {
      totalRevenue,
      totalItemsSold,
      totalProducts: sellerProducts.length,
      totalOrders: sellerOrders.length,
      lowStockCount,
      outOfStockCount,
    };
  }, [sellerOrders, sellerProducts, user?.uid]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Seller Center</Text>
          <Text style={styles.headerSubtitle}>
            ภาพรวมร้านค้า • {user?.displayName || user?.email}
          </Text>
        </View>
        {onSwitchToBuyer ? (
          <TouchableOpacity
            style={styles.switchBtn}
            onPress={onSwitchToBuyer}
            activeOpacity={0.8}
          >
            <Ionicons name="storefront-outline" size={16} color="#FFFFFF" />
            <Text style={styles.switchBtnText}>โหมดผู้ซื้อ</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#F57224" />
          <Text style={styles.loadingText}>กำลังโหลดข้อมูลร้านค้า...</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.revenueCard}>
            <View style={styles.revenueHeader}>
              <Text style={styles.revenueLabel}>ยอดขายรวมของร้าน</Text>
              <Ionicons name="trending-up" size={22} color="#FFD1B3" />
            </View>
            <Text style={styles.revenueValue}>
              ฿{metrics.totalRevenue.toLocaleString('th-TH')}
            </Text>
            <Text style={styles.revenueNote}>
              คำนวณจากคำสั่งซื้อทั้งหมด {metrics.totalOrders} รายการ
            </Text>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <View style={[styles.statIconBg, { backgroundColor: '#FFF3E0' }]}>
                <Ionicons name="cube-outline" size={24} color="#F57224" />
              </View>
              <Text style={styles.statValue}>{metrics.totalItemsSold}</Text>
              <Text style={styles.statLabel}>จำนวนชิ้นที่ขายได้</Text>
            </View>

            <View style={styles.statCard}>
              <View style={[styles.statIconBg, { backgroundColor: '#EEF0FF' }]}>
                <Ionicons name="pricetags-outline" size={24} color="#0F146D" />
              </View>
              <Text style={styles.statValue}>{metrics.totalProducts}</Text>
              <Text style={styles.statLabel}>สินค้าทั้งหมดในร้าน</Text>
            </View>
          </View>

          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>สถานะคลังสินค้า</Text>
            <View style={styles.healthRow}>
              <View style={styles.healthItem}>
                <Ionicons name="warning-outline" size={20} color="#FF6F00" />
                <Text style={styles.healthText}>
                  สินค้าใกล้หมด (1-5 ชิ้น):{' '}
                  <Text style={styles.healthBold}>{metrics.lowStockCount}</Text>
                </Text>
              </View>
              <View style={styles.healthItem}>
                <Ionicons
                  name="alert-circle-outline"
                  size={20}
                  color="#D32F2F"
                />
                <Text style={styles.healthText}>
                  สินค้าหมดสต็อก:{' '}
                  <Text style={styles.healthBold}>
                    {metrics.outOfStockCount}
                  </Text>
                </Text>
              </View>
            </View>
          </View>
        </ScrollView>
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
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#D0D5FF',
    marginTop: 2,
  },
  switchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  switchBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 5,
  },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    color: '#666666',
    fontSize: 14,
  },
  scrollContent: {
    padding: 16,
  },
  revenueCard: {
    backgroundColor: '#F57224',
    borderRadius: 16,
    padding: 20,
    marginBottom: 14,
    elevation: 3,
    shadowColor: '#F57224',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
  },
  revenueHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  revenueLabel: {
    color: '#FFF3E0',
    fontSize: 14,
    fontWeight: '600',
  },
  revenueValue: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '800',
    marginTop: 8,
  },
  revenueNote: {
    color: '#FFE0CC',
    fontSize: 12,
    marginTop: 6,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  statCard: {
    width: '48.5%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
  },
  statIconBg: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '800',
    color: '#222222',
  },
  statLabel: {
    fontSize: 13,
    color: '#666666',
    marginTop: 2,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F146D',
    marginBottom: 12,
  },
  healthRow: {
    gap: 10,
  },
  healthItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  healthText: {
    fontSize: 14,
    color: '#444444',
    marginLeft: 8,
  },
  healthBold: {
    fontWeight: '700',
    color: '#222222',
  },
});